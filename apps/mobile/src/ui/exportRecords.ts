/**
 * 把问事录交出去（domain/exportRecords 写内容）：iPhone 上弹系统分享，可存进备忘录、发微信、邮件或打印成 PDF；
 * 网页上「存为 PDF」打开打印（选「存储为 PDF」），「导出文字」下载一份 .txt。
 * iPhone 上「存为 PDF」由原生 PdfExport（ios/App/App/SceneDelegate.swift）把同一份排好的网页排成 A4 PDF，
 * 再弹系统分享（存到文件、微信、邮件、打印）。
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

export const nativeExport = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

/** iPhone: the system share sheet with the text (备忘录, 微信, 邮件, 打印…). */
export async function shareText(title: string, text: string): Promise<'shared' | 'cancelled' | 'failed'> {
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title, text, dialogTitle: title });
    return 'shared';
  } catch (e) {
    return /cancel/i.test(String((e as Error)?.message ?? e)) ? 'cancelled' : 'failed';
  }
}

/** Browser: the text as a .txt file. */
export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Browser: the page printed (the print dialog offers 存储为 PDF / Save as PDF). */
export function printHtml(html: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc || !frame.contentWindow) return frame.remove();
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  // Fonts first, so the PDF is in the right face.
  void (doc.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(go, 50));
}

interface PdfExportPlugin {
  share(o: { html: string; fileName: string; title: string; footer: string }): Promise<{ completed: boolean }>;
}
const PdfExport = registerPlugin<PdfExportPlugin>('PdfExport');

const FONT_FILES = { body: '/fonts/wengua-serif-body.woff2', heading: '/fonts/wengua-serif-heading.woff2' };

async function dataUrl(path: string): Promise<string | undefined> {
  try {
    const blob = await (await fetch(path)).blob();
    return await new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).replace(/^data:[^;,]*/, 'data:font/woff2'));
      r.onerror = () => no(r.error);
      r.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/** The app's 宋体 faces: plain URLs in the browser; inlined on iPhone, where the PDF is drawn in a separate web view. */
export async function exportFonts(): Promise<{ body?: string; heading?: string }> {
  if (!nativeExport()) return FONT_FILES;
  const [body, heading] = await Promise.all([dataUrl(FONT_FILES.body), dataUrl(FONT_FILES.heading)]);
  return { body, heading };
}

/** iPhone: the page laid out as an A4 PDF and handed to the share sheet. 'unavailable' on an older app build. */
export async function sharePdf(html: string, fileName: string, title: string, footer: string): Promise<'shared' | 'cancelled' | 'unavailable' | 'failed'> {
  try {
    const r = await PdfExport.share({ html, fileName, title, footer });
    return r.completed ? 'shared' : 'cancelled';
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/not implemented|unimplemented|not available/i.test(msg)) return 'unavailable';
    return /cancel/i.test(msg) ? 'cancelled' : 'failed';
  }
}
