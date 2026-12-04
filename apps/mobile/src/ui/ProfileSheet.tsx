/**
 * 个人资料（2026-12-03，用户：要能上传自己的头像、改名字）：从「我的」点头像或名字、或「设置 → 账号与安全」
 * 打开。头像从相册选或当场拍，裁成中间的正方形、缩小后存（ui/avatar）；名字最多 16 个字。随账号保存，
 * 换手机登录同一账号也在。只在「我的」显示，不上分享出去的卦签。
 */
import { useRef, useState } from 'react';
import type { Strings } from '../domain/i18n';
import { NAME_MAX, cleanName } from '../domain/profile';
import { shrinkPhoto } from './avatar';
import { useEdgeSwipeBack } from './edgeSwipe';
import '../me.css';

export interface ProfileDraft {
  name: string;
  avatar: string | null;
}

/** 头像: the photo, or the name's first character on 玄墨绿. */
export function Avatar({ name, avatar, className = 'mx-avatar' }: { name: string; avatar?: string | null; className?: string }) {
  return avatar ? (
    <span className={`${className} has-photo`} aria-hidden="true">
      <img src={avatar} alt="" draggable={false} />
    </span>
  ) : (
    <span className={className} aria-hidden="true">
      {[...name][0] ?? ''}
    </span>
  );
}

interface Props {
  t: Strings;
  name: string;
  avatar: string | null;
  /** Resolves 'synced', or 'local' when it is kept on this device and goes up to the account later. */
  onSave: (p: ProfileDraft) => Promise<'synced' | 'local'>;
  onClose: () => void;
}

export function ProfileSheet({ t, name: name0, avatar: avatar0, onSave, onClose }: Props) {
  const [name, setName] = useState(name0);
  const [avatar, setAvatar] = useState<string | null>(avatar0);
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const swipe = useEdgeSwipeBack(onClose, 4);
  const clean = cleanName(name);
  const changed = clean !== cleanName(name0) || avatar !== avatar0;
  const pick = () => file.current?.click();
  const save = async () => {
    if (!clean) {
      setNote(t.profileNameEmpty);
      return;
    }
    if (!changed) {
      onClose();
      return;
    }
    setBusy('save');
    setNote(null);
    try {
      const how = await onSave({ name: clean, avatar });
      if (how === 'local') setNote(t.profileSavedLocal);
      else onClose();
    } catch {
      setNote(t.profileSaveFailed);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="mx mx-profile-edit" role="dialog" aria-modal="true" aria-label={t.profileTitle} {...swipe}>
      <header className="mx-bar">
        <button type="button" className="mx-icon" onClick={onClose} aria-label={t.back}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2>{t.profileTitle}</h2>
        <button type="button" className="mx-bar-text" disabled={!!busy || !clean} onClick={() => void save()}>
          {busy === 'save' ? t.profileSaving : t.profileSave}
        </button>
      </header>

      <main className="mx-body">
        <section className="mx-photo">
          <button type="button" className="mx-photo-btn" onClick={pick} disabled={!!busy} aria-label={avatar ? t.profilePhotoChange : t.profilePhotoAdd}>
            <Avatar name={clean || name0 || t.meGuest} avatar={avatar} className="mx-avatar is-big" />
            <span className="mx-photo-cam" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4zM12 10.5a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" />
              </svg>
            </span>
          </button>
          <div className="mx-photo-links">
            <button type="button" onClick={pick} disabled={!!busy}>
              {busy === 'photo' ? t.profilePhotoReading : avatar ? t.profilePhotoChange : t.profilePhotoAdd}
            </button>
            {avatar && (
              <button type="button" className="is-quiet" onClick={() => setAvatar(null)} disabled={!!busy}>
                {t.profilePhotoRemove}
              </button>
            )}
          </div>
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setBusy('photo');
              setNote(null);
              try {
                setAvatar(await shrinkPhoto(f));
              } catch {
                setNote(t.profilePhotoBad);
              } finally {
                setBusy(null);
              }
            }}
          />
        </section>

        <section className="mx-group">
          <label className="mx-row mx-field">
            <span>{t.profileName}</span>
            <input
              value={name}
              maxLength={NAME_MAX * 2}
              placeholder={t.profileNameHint}
              enterKeyHint="done"
              autoComplete="nickname"
              onChange={(e) => {
                setNote(null);
                setName([...e.target.value].slice(0, NAME_MAX).join(''));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
          </label>
        </section>
        <p className="mx-note">{t.profileNote(NAME_MAX)}</p>
        {note && (
          <p className="mx-note mx-note-strong" role="status">
            {note}
          </p>
        )}
      </main>
    </div>
  );
}
