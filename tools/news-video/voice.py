"""把新闻稿读成配音，并给出每个词的时间。用法：voice.py 新闻稿.json 输出目录"""
import json, os, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
import soundfile as sf

HERE = Path(__file__).parent
MODEL = HERE / "voice-model"
RATE = 24000
GAP, SCENE_GAP, TAIL = 0.18, 0.35, 3.2  # 句间、场景间、片尾来源页（秒）


def speaker():
    if (MODEL / "model.onnx").exists():
        from kokoro_onnx import Kokoro

        style = np.fromfile(MODEL / "am_michael.bin", dtype=np.float32).reshape(-1, 1, 256)
        np.savez(MODEL / "voices.npz", am_michael=style)
        engine = Kokoro(str(MODEL / "model.onnx"), str(MODEL / "voices.npz"))
        return "kokoro", lambda text: engine.create(text, voice="am_michael", speed=1.08, lang="en-us")[0]

    # shortcut: 机器腔，只用来试排版；要发布先下载 voice-model
    import espeakng_loader

    def robot(text):
        import ctypes

        lib = ctypes.CDLL(espeakng_loader.get_library_path())
        rate = lib.espeak_Initialize(1, 0, espeakng_loader.get_data_path().encode(), 0)
        chunks = []
        kind = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)

        def collect(wav, n, _):
            if wav and n > 0:
                chunks.append(np.ctypeslib.as_array(wav, (n,)).copy())
            return 0

        callback = kind(collect)
        lib.espeak_SetSynthCallback(callback)
        lib.espeak_SetVoiceByName(b"en-us")
        data = text.encode()
        lib.espeak_Synth(data, len(data) + 1, 0, 0, 0, 1, None, None)
        lib.espeak_Synchronize()
        audio = np.concatenate(chunks).astype(np.float32) / 32768
        t = np.arange(int(len(audio) * RATE / rate)) * rate / RATE
        return np.interp(t, np.arange(len(audio)), audio).astype(np.float32)

    return "espeak", robot


def words_of(text, start, length):
    """按字母数分摊时间，逗号多留停顿。整体提前 0.15 秒：拿语音识别对过，不提前字幕会慢半拍。"""
    words = text.split()
    weight = [len(w.strip(".,?!'")) + 1.5 + (4 if w[-1] == "," else 0) for w in words]
    out, t = [], start
    for w, k in zip(words, weight):
        d = length * k / sum(weight)
        out.append({"w": w, "t": round(max(0, t - 0.15), 3), "d": round(d, 3)})
        t += d
    return out


def bed(seconds, cuts):
    """低音铺底加换场声，全部现场合成，没有版权问题。"""
    t = np.arange(int(seconds * RATE)) / RATE
    pad = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(55, 1), (82.4, 0.6), (110, 0.35), (130.8, 0.2)])
    pulse = np.exp(-((t % 0.6) / 0.12)) * np.sin(2 * np.pi * 62 * t)
    music = 0.020 * pad * (0.8 + 0.2 * np.sin(2 * np.pi * 0.1 * t)) + 0.05 * pulse
    rng = np.random.default_rng(1)
    for cut in cuts:
        n = int(0.55 * RATE)
        noise = np.convolve(rng.standard_normal(n), np.ones(24) / 24, "same")
        i = max(0, int((cut - 0.3) * RATE))
        part = noise * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.22
        music[i : i + n] += part[: len(music) - i]
    fade = np.clip(np.minimum(t / 0.4, (seconds - t) / 1.2), 0, 1)
    return music * fade


def main(story_path, out):
    story = json.loads(Path(story_path).read_text())
    name, speak = speaker()
    parts, scenes, at = [], [], 0.25
    for scene in story["scenes"]:
        start, words = at, []
        for line in scene["say"]:
            audio = np.asarray(speak(line["text"]), dtype=np.float32)
            parts.append((at, audio))
            loud = np.flatnonzero(np.abs(audio) > 0.03 * np.abs(audio).max()) / RATE  # 去掉句子前后的静音
            words += words_of(line["text"], at + loud[0], loud[-1] - loud[0])
            at += len(audio) / RATE + GAP
        at += SCENE_GAP
        scenes.append({"start": round(start, 3), "end": round(at, 3), "words": words})
    scenes[0]["start"] = 0
    total = at + TAIL
    track = np.zeros(int(total * RATE), dtype=np.float32)
    for t, audio in parts:
        i = int(t * RATE)
        track[i : i + len(audio)] += audio / max(1e-6, np.abs(audio).max()) * 0.85
    mix = track + bed(total, [s["start"] for s in scenes[1:]] + [at])[: len(track)]
    sf.write(Path(out) / "voice.wav", np.clip(mix, -0.98, 0.98), RATE)
    timing = {"voice": name, "total": round(total, 3), "outro": round(at, 3), "scenes": scenes}
    (Path(out) / "timing.json").write_text(json.dumps(timing))
    print(f"配音：{name}，{total:.1f} 秒")


main(*sys.argv[1:3])
