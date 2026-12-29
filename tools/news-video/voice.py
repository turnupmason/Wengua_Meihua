"""把新闻稿读成配音，并给出每个词的时间。用法：voice.py 新闻稿.json 输出目录"""
import hashlib, json, sys
from pathlib import Path
import numpy as np
import soundfile as sf

HERE = Path(__file__).parent
MODEL = HERE / "voice-model"
RATE = 24000
GAP, SCENE_GAP, TAIL = 0.14, 0.25, 3.1  # 句间、场景间、统一片尾（秒）
HISS = 0.03  # 旧版的观众白噪声是 0.25，正常配乐加敲击不到 0.01
HOST = "am_michael", 0.98  # 片尾每条都用同一个声音
BYE = "Follow, for more news every day."


def speaker(voice, speed):
    if (MODEL / "model.onnx").exists():
        engine = None

        def say(text):  # 念过的句子存在 voice-model/said，改画面时不用重念
            nonlocal engine
            keep = MODEL / "said" / (hashlib.sha1(f"{voice}|{speed}|{text}".encode()).hexdigest() + ".npy")
            if keep.exists():
                return np.load(keep)
            if not engine:
                from kokoro_onnx import Kokoro

                style = np.fromfile(MODEL / f"{voice}.bin", dtype=np.float32).reshape(-1, 1, 256)
                np.savez(MODEL / f"{voice}.npz", **{voice: style})
                engine = Kokoro(str(MODEL / "model.onnx"), str(MODEL / f"{voice}.npz"))
            wav = engine.create(text, voice=voice, speed=speed, lang="en-us")[0]
            keep.parent.mkdir(exist_ok=True)
            np.save(keep, wav)
            return wav

        return voice, say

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


def _env(n, a, d):
    t = np.arange(n) / RATE
    return np.minimum(t / a, 1) * np.exp(-t / d), t


def _noise(n, width, seed):
    return np.convolve(np.random.default_rng(seed).standard_normal(n), np.ones(width) / width**0.5, "same")


def sound(kind, seed=1):
    """现场合成音效，没有版权问题。"""
    def n(s):
        return int(s * RATE)
    if kind == "boom":
        e, t = _env(n(2.2), 0.004, 0.5)
        return 0.8 * e * np.sin(2 * np.pi * (38 * t + 9 * (1 - np.exp(-t * 9)))) + 0.16 * e * _noise(len(t), 30, seed)
    if kind == "jet":
        t = np.arange(n(2.2)) / RATE
        return 0.12 * np.exp(-(((t - 1) / 0.42) ** 2)) * _noise(len(t), 48, seed)
    if kind == "rumble":
        t = np.arange(n(4.5)) / RATE
        return 0.13 * np.minimum(t / 0.5, 1) * np.clip((4.5 - t) / 2, 0, 1) * _noise(len(t), 70, seed)
    if kind == "thunder":
        e, t = _env(n(2.8), 0.002, 0.7)
        return 0.3 * e * _noise(len(t), 45, seed) * (1 + 0.6 * np.sin(2 * np.pi * 7 * t)) + 0.35 * np.exp(-t * 28) * _noise(len(t), 3, seed) * 0.6
    if kind == "stamp":
        e, t = _env(n(0.4), 0.001, 0.07)
        return 0.6 * e * np.sin(2 * np.pi * 85 * t) + 0.14 * e * _noise(len(t), 5, seed)
    if kind == "swish":  # 一阵低沉的风，不带嘶嘶声
        t = np.arange(n(0.4)) / RATE
        return 0.13 * np.sin(np.pi * t / 0.4) ** 2 * _noise(len(t), 36, seed)
    if kind == "win":  # 赢了：两下明亮的和弦。原来用白噪声装观众欢呼，用户嫌吵
        t = np.arange(n(1.6)) / RATE
        return sum(0.10 * (t >= d) * np.exp(-np.maximum(0, t - d) / 0.4) * np.sin(2 * np.pi * f * (t - d)) for d, k in [(0, 1), (0.16, 1.335)] for f in [k * 392, k * 493.88, k * 587.33, k * 784])
    if kind == "pop":  # 连着数数、连着进球用的轻响
        e, t = _env(n(0.12), 0.002, 0.03)
        return 0.4 * e * np.sin(2 * np.pi * (330 * t + 4 * (1 - np.exp(-t * 60))))
    if kind == "horn":
        t = np.arange(n(1.1)) / RATE
        return 0.10 * np.minimum(t / 0.02, 1) * np.clip((1.1 - t) / 0.1, 0, 1) * np.sign(np.sin(2 * np.pi * 233 * t)) * (0.7 + 0.3 * np.sin(2 * np.pi * 349 * t))
    if kind == "tick":
        e, t = _env(n(0.12), 0.001, 0.03)
        return 0.22 * e * np.sin(2 * np.pi * 880 * t)
    if kind == "sting":  # 频道片尾：三个上行音，每条都一样，听熟了就认得
        t = np.arange(n(2.0)) / RATE
        return sum(0.2 * (t >= d) * np.exp(-np.maximum(0, t - d) / 0.45) * (np.sin(2 * np.pi * f * (t - d)) + 0.35 * np.sin(4 * np.pi * f * (t - d))) for d, f in [(0, 392), (0.13, 523.25), (0.26, 783.99)])
    raise SystemExit(f"没有这个音效：{kind}")


def bed(seconds, cuts, music):
    """按每条的调子和速度现做配乐：root 主音、bpm 速度、beat 有没有鼓点。"""
    t = np.arange(int(seconds * RATE)) / RATE
    step, root = 60 / music.get("bpm", 100), music.get("root", 55)
    pad = sum(a * np.sin(2 * np.pi * root * r * t) for r, a in [(1, 1), (1.5, 0.6), (2, 0.35), (2.378, 0.2)])
    out = 0.018 * pad * (0.8 + 0.2 * np.sin(2 * np.pi * 0.1 * t))
    out += 0.07 * np.exp(-(t % step) / 0.11) * np.sin(2 * np.pi * (52 * (t % step) + 5 * (1 - np.exp(-(t % step) * 30))))
    notes = [1, 1, 1.189, 1, 1.498, 1, 1.335, 1.189]
    n = (t / (step / 2)).astype(int)
    freq = 2 * root * np.array(notes)[n % 8]
    out += 0.016 * np.exp(-(t % (step / 2)) / 0.12) * np.sign(np.sin(2 * np.pi * freq * t))
    if music.get("beat"):
        off = (t + step) % (2 * step)
        out += 0.03 * np.exp(-off / 0.05) * _noise(len(t), 10, 3)
    for cut in cuts:
        k = int(0.5 * RATE)
        w = _noise(k, 24, 1) * np.sin(np.linspace(0, np.pi, k)) ** 2 * 0.045
        i = max(0, int((cut - 0.25) * RATE))
        out[i : i + k] += w[: len(out) - i]
    return out * np.clip(np.minimum(t / 0.2, (seconds - t) / 0.6), 0, 1)


def moments(scene, words, start):
    """动作的时间：念到 on 那个词（nth 第几次出现）再加 plus 秒；没写 on 就从本幕开头算。"""
    clean = lambda w: "".join(c for c in w.lower() if c.isalnum())
    out = []
    for fx in scene.get("fx", []):
        base = start
        if "on" in fx:
            want = clean(fx["on"])
            hits = [w["t"] for w in words if clean(w["w"]) == want] or [w["t"] for w in words if clean(w["w"]).startswith(want)]
            base = hits[fx.get("nth", 1) - 1]
        out.append({**fx, "t": round(base + fx.get("plus", 0), 3)})
    return out


def main(story_path, out):
    story = json.loads(Path(story_path).read_text())
    name, speak = speaker(story.get("voice", "am_michael"), story.get("speed", 1.08))
    host = speaker(*HOST)[1]
    parts, scenes, at = [], [], 0.15  # 没有片头，第一帧就是新闻
    for scene in story["scenes"]:
        start, words = at, []
        for line in scene["say"]:
            # 句首加逗号：不加的话第一个辅音会念丢，「Beau」听成「Oh」，「Four」听成「Or」
            audio = np.asarray(speak(", " + line.get("read", line["text"])), dtype=np.float32)
            parts.append((at, audio))
            loud = np.flatnonzero(np.abs(audio) > 0.03 * np.abs(audio).max()) / RATE  # 去掉句子前后的静音
            words += words_of(line["text"], at + loud[0], loud[-1] - loud[0])
            at += len(audio) / RATE + GAP + line.get("pause", 0)
        at += SCENE_GAP
        scenes.append({"start": round(start, 3), "end": round(at, 3), "words": words, "fx": moments(scene, words, start)})
    scenes[0]["start"] = 0
    total = at + TAIL
    parts.append((at + 0.55, np.asarray(host(BYE), dtype=np.float32)))
    track = np.zeros(int(total * RATE), dtype=np.float32)

    def put(t, audio):
        i = max(0, int(t * RATE))
        audio = audio[: max(0, len(track) - i)]
        track[i : i + len(audio)] += audio

    for t, audio in parts:
        put(t, audio / max(1e-6, np.abs(audio).max()) * 0.85)
    # 有人说话时把音效和配乐压低，别盖住地名、数字
    talk = np.convolve((np.abs(track[::240]) > 0.03).astype(float), np.ones(25) / 25, "same")
    duck = 1 - 0.68 * np.clip(np.interp(np.arange(len(track)), np.arange(len(talk)) * 240, talk) * 1.6, 0, 1)
    speech, track = track, np.zeros_like(track)
    for fx in (f for s in scenes for f in s["fx"] if f.get("sound")):
        for k in range(fx.get("times", 1)):
            put(fx["t"] + k * fx.get("every", 0.1), sound(fx["sound"], k + 1) * fx.get("vol", 1) * 0.8)
    for t, kind, vol in [(0.02, "stamp", 0.2), (at + 0.05, "swish", 1), (at + 0.12, "sting", 0.8)]:
        put(t, sound(kind) * vol)
    under = duck * (track + bed(total, [s["start"] for s in scenes[1:]], story.get("music", {}))[: len(track)])
    # 关口：高频（2.5 千赫以上）底噪连响半秒以上，就是用户说的「嗖嗖嗖好吵」，不许出片
    step = RATE // 20
    high = np.sqrt((np.diff(under, 2)[: len(under) // step * step - step].reshape(-1, step) ** 2).mean(1))  # 每 50 毫秒的高频响度
    hiss = np.lib.stride_tricks.sliding_window_view(high, 10).min(1)  # 半秒里最轻的那一刻都这么响，才算连响；单下敲击不算
    if hiss.max() > HISS:
        raise SystemExit(f"音效太吵：{hiss.argmax() / 20:.1f} 秒起一直嘶嘶响（{hiss.max():.4f}，上限 {HISS}），换个音效或调小 vol")
    mix = speech + under
    sf.write(Path(out) / "voice.wav", np.tanh(mix * 0.95), RATE)
    timing = {"voice": name, "total": round(total, 3), "outro": round(at, 3), "scenes": scenes}
    (Path(out) / "timing.json").write_text(json.dumps(timing))
    print(f"配音：{name}，{total:.1f} 秒")


main(*sys.argv[1:3])
