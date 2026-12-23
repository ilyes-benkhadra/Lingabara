import * as SecureStore from 'expo-secure-store';

// Le trousseau du téléphone refuse les valeurs de plus de 2 Ko : la session y est rangée en morceaux.
const SIZE = 1800;
const part = (k: string, i: number) => `${k}.${i}`;

export const sessionStorage = {
  async getItem(k: string): Promise<string | null> {
    const n = Number(await SecureStore.getItemAsync(`${k}.n`));
    if (!n) return null;
    const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(part(k, i))));
    return parts.some((p) => p === null) ? null : parts.join('');
  },
  async setItem(k: string, v: string): Promise<void> {
    const n = Math.ceil(v.length / SIZE);
    const before = Number(await SecureStore.getItemAsync(`${k}.n`)) || 0;
    for (let i = 0; i < n; i++) await SecureStore.setItemAsync(part(k, i), v.slice(i * SIZE, (i + 1) * SIZE));
    await SecureStore.setItemAsync(`${k}.n`, String(n));
    for (let i = n; i < before; i++) await SecureStore.deleteItemAsync(part(k, i));
  },
  async removeItem(k: string): Promise<void> {
    const n = Number(await SecureStore.getItemAsync(`${k}.n`)) || 0;
    await SecureStore.deleteItemAsync(`${k}.n`);
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(part(k, i));
  },
};
