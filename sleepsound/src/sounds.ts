import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

export const DEFAULT_SOUND_ID = 'default';
export const DEFAULT_SOUND_SOURCE = require('../assets/alarm.wav') as number;

export interface SoundItem {
  id: string;
  name: string;
  uri: string; // 앱 안에 복사해 둔 파일 주소(원본 파일이 지워져도 유지)
}

export type SoundMode = 'fixed' | 'random';

export interface SoundSettings {
  sounds: SoundItem[];
  soundMode: SoundMode;
  fixedId: string; // 고정 모드에서 쓸 소리
  randomIds: string[]; // 랜덤 모드에서 후보로 고른 소리
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  sounds: [],
  soundMode: 'fixed',
  fixedId: DEFAULT_SOUND_ID,
  randomIds: [DEFAULT_SOUND_ID],
};

function soundsDir(): Directory {
  const dir = new Directory(Paths.document, 'alarm-sounds');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** 기기 파일에서 소리를 여러 개 골라 앱 안으로 복사한다. 취소하면 빈 배열. */
export async function importSounds(): Promise<SoundItem[]> {
  const res = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled) return [];
  const dir = soundsDir();
  const out: SoundItem[] = [];
  for (const asset of res.assets) {
    try {
      const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const ext = (asset.name.match(/\.[A-Za-z0-9]{1,5}$/) ?? ['.mp3'])[0];
      const dest = new File(dir, `${id}${ext}`);
      await new File(asset.uri).copy(dest);
      out.push({ id, name: asset.name.replace(/\.[A-Za-z0-9]{1,5}$/, ''), uri: dest.uri });
    } catch {
      // 한 파일이 실패해도 나머지는 계속 추가한다.
    }
  }
  return out;
}

export function deleteSoundFile(item: SoundItem): void {
  try {
    const f = new File(item.uri);
    if (f.exists) f.delete();
  } catch {}
}

function sourceFor(id: string, s: SoundSettings): string | number {
  if (id === DEFAULT_SOUND_ID) return DEFAULT_SOUND_SOURCE;
  const item = s.sounds.find((x) => x.id === id);
  if (!item) return DEFAULT_SOUND_SOURCE;
  try {
    return new File(item.uri).exists ? item.uri : DEFAULT_SOUND_SOURCE; // 파일이 없어졌으면 기본음
  } catch {
    return DEFAULT_SOUND_SOURCE;
  }
}

/** 알람이 울릴 때 쓸 소리를 정한다. 랜덤 모드면 고른 것 중 하나. */
export function pickAlarmSource(s: SoundSettings): string | number {
  if (s.soundMode === 'fixed') return sourceFor(s.fixedId, s);
  const pool = s.randomIds.length ? s.randomIds : [DEFAULT_SOUND_ID];
  return sourceFor(pool[Math.floor(Math.random() * pool.length)], s);
}

export function previewSource(id: string, s: SoundSettings): string | number {
  return sourceFor(id, s);
}
