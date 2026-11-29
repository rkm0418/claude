import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import type { Settings } from './storage';
import {
  DEFAULT_SOUND_ID,
  SoundItem,
  deleteSoundFile,
  importSounds,
  previewSource,
} from './sounds';
import { C } from './theme';

export function SoundPicker({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const all: SoundItem[] = useMemo(
    () => [{ id: DEFAULT_SOUND_ID, name: '기본 알람음', uri: '' }, ...settings.sounds],
    [settings.sounds],
  );
  const isRandom = settings.soundMode === 'random';

  const stop = () => {
    try {
      playerRef.current?.pause();
      playerRef.current?.remove();
    } catch {}
    playerRef.current = null;
    setPlaying(null);
  };
  useEffect(() => stop, []);

  const preview = (id: string) => {
    if (playing === id) return stop();
    stop();
    try {
      const pl = createAudioPlayer(previewSource(id, settings));
      pl.play();
      playerRef.current = pl;
      setPlaying(id);
      setTimeout(() => {
        if (playerRef.current === pl) stop();
      }, 8000);
    } catch {
      setMsg('이 소리는 재생할 수 없어요.');
    }
  };

  const add = async () => {
    setMsg(null);
    try {
      const added = await importSounds();
      if (added.length === 0) return;
      update({
        sounds: [...settings.sounds, ...added],
        // 새로 추가한 소리는 랜덤 후보에 자동으로 넣고, 고정 모드에서는 첫 번째를 바로 선택한다.
        randomIds: [...settings.randomIds, ...added.map((a) => a.id)],
        fixedId: settings.fixedId === DEFAULT_SOUND_ID && settings.sounds.length === 0 ? added[0].id : settings.fixedId,
      });
    } catch {
      setMsg('파일을 불러오지 못했어요. 다른 파일로 다시 시도해 주세요.');
    }
  };

  const remove = (item: SoundItem) => {
    stop();
    deleteSoundFile(item);
    const randomIds = settings.randomIds.filter((x) => x !== item.id);
    update({
      sounds: settings.sounds.filter((x) => x.id !== item.id),
      randomIds: randomIds.length ? randomIds : [DEFAULT_SOUND_ID],
      fixedId: settings.fixedId === item.id ? DEFAULT_SOUND_ID : settings.fixedId,
    });
  };

  const toggleRandom = (id: string) => {
    const has = settings.randomIds.includes(id);
    if (has && settings.randomIds.length === 1) return; // 최소 한 개는 남긴다
    update({ randomIds: has ? settings.randomIds.filter((x) => x !== id) : [...settings.randomIds, id] });
  };

  return (
    <View>
      <View style={s.modes}>
        <Pressable style={[s.modeBtn, !isRandom && s.modeOn]} onPress={() => update({ soundMode: 'fixed' })}>
          <Text style={[s.modeTxt, !isRandom && { color: C.onAccent }]}>하나로 고정</Text>
        </Pressable>
        <Pressable style={[s.modeBtn, isRandom && s.modeOn]} onPress={() => update({ soundMode: 'random' })}>
          <Text style={[s.modeTxt, isRandom && { color: C.onAccent }]}>고른 것 중 랜덤</Text>
        </Pressable>
      </View>
      <Text style={s.sub}>
        {isRandom ? `체크한 ${settings.randomIds.length}개 중에서 알람이 울릴 때마다 무작위로 골라요.` : '선택한 소리 하나로 항상 울려요.'}
      </Text>
      {all.map((item) => {
        const selected = isRandom ? settings.randomIds.includes(item.id) : settings.fixedId === item.id;
        return (
          <View key={item.id} style={s.soundRow}>
            <Pressable style={s.soundMain} onPress={() => (isRandom ? toggleRandom(item.id) : update({ fixedId: item.id }))}>
              <View style={[isRandom ? s.check : s.radio, selected && s.selOn]}>
                {selected && <Text style={s.checkMark}>{isRandom ? '✓' : '●'}</Text>}
              </View>
              <Text style={s.soundName} numberOfLines={1}>{item.name}</Text>
            </Pressable>
            <Pressable style={s.iconBtn} onPress={() => preview(item.id)}>
              <Text style={s.iconTxt}>{playing === item.id ? '■' : '▶'}</Text>
            </Pressable>
            {item.id !== DEFAULT_SOUND_ID && (
              <Pressable style={s.iconBtn} onPress={() => remove(item)}>
                <Text style={[s.iconTxt, { color: C.bad }]}>✕</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <Pressable style={s.addBtn} onPress={add}>
        <Text style={s.addTxt}>＋ 기기에서 소리 추가</Text>
      </Pressable>
      {msg && <Text style={[s.sub, { color: C.bad }]}>{msg}</Text>}
      <Text style={[s.sub, { fontSize: 12, marginTop: 14 }]}>
        정각 백업 알림은 앱이 꺼져도 울려야 해서 기기 기본 알림음을 써요.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 8 },
  modeBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, backgroundColor: C.card2, alignItems: 'center' },
  modeOn: { backgroundColor: C.accent },
  modeTxt: { color: C.sub, fontWeight: '700', fontSize: 14 },
  sub: { color: C.sub, fontSize: 14, lineHeight: 20, marginTop: 10 },
  soundRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 },
  soundMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  soundName: { flex: 1, color: C.text, fontSize: 16 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.sub, alignItems: 'center', justifyContent: 'center' },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.sub, alignItems: 'center', justifyContent: 'center' },
  selOn: { borderColor: C.accent, backgroundColor: C.accent },
  checkMark: { color: C.onAccent, fontSize: 12, fontWeight: '800' },
  iconBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  iconTxt: { color: C.text, fontSize: 14 },
  addBtn: { backgroundColor: C.card2, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  addTxt: { color: C.text, fontSize: 15, fontWeight: '700' },
});
