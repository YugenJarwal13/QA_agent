import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { RunForm } from '@/api/payload';

type Secrets = Pick<RunForm['auth'], 'password' | 'cookieValue' | 'headerValue'>;

export type Preset = { id: string; name: string; savedAt: number; form: RunForm; hasSecrets: boolean };

type PresetsState = {
  presets: Preset[];
  upsert: (preset: Preset) => void;
  remove: (id: string) => void;
};

export const usePresets = create<PresetsState>()(
  persist(
    (set) => ({
      presets: [],
      upsert: (preset) =>
        set((s) => ({ presets: [preset, ...s.presets.filter((p) => p.id !== preset.id)].slice(0, 30) })),
      remove: (id) => set((s) => ({ presets: s.presets.filter((p) => p.id !== id) })),
    }),
    { name: 'qa-agent.presets.v1', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

export const secureStorageAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

const secretKey = (id: string) => `qa_agent_preset_${id.replace(/[^A-Za-z0-9._-]/g, '_')}`;

function stripSecrets(form: RunForm): RunForm {
  return { ...form, auth: { ...form.auth, password: '', cookieValue: '', headerValue: '' } };
}

/**
 * Saves a Developer Studio preset. Target-site credentials are never written to
 * AsyncStorage; when `rememberSecrets` is set they go to the OS keychain/keystore.
 */
export async function savePreset(name: string, form: RunForm, rememberSecrets: boolean): Promise<Preset> {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const secrets: Secrets = {
    password: form.auth.password,
    cookieValue: form.auth.cookieValue,
    headerValue: form.auth.headerValue,
  };
  const hasAnySecret = Boolean(secrets.password || secrets.cookieValue || secrets.headerValue);
  let hasSecrets = false;
  if (rememberSecrets && hasAnySecret && secureStorageAvailable) {
    await SecureStore.setItemAsync(secretKey(id), JSON.stringify(secrets), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    hasSecrets = true;
  }
  const preset: Preset = { id, name: name.trim(), savedAt: Date.now(), form: stripSecrets(form), hasSecrets };
  usePresets.getState().upsert(preset);
  return preset;
}

export async function loadPresetForm(preset: Preset): Promise<RunForm> {
  if (!preset.hasSecrets || !secureStorageAvailable) return preset.form;
  try {
    const raw = await SecureStore.getItemAsync(secretKey(preset.id));
    if (!raw) return preset.form;
    const secrets = JSON.parse(raw) as Secrets;
    return { ...preset.form, auth: { ...preset.form.auth, ...secrets } };
  } catch {
    return preset.form;
  }
}

export async function deletePreset(preset: Preset): Promise<void> {
  usePresets.getState().remove(preset.id);
  if (preset.hasSecrets && secureStorageAvailable) {
    await SecureStore.deleteItemAsync(secretKey(preset.id)).catch(() => undefined);
  }
}
