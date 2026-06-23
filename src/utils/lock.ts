import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { getSetting, setSetting } from '../database/database';

export const PIN_LENGTH = 6;
const SALT = 'my-wallet::lock::v1';

export const hashPin = (pin: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, SALT + pin);

export const isLockEnabled = async () => (await getSetting('lock_enabled')) === '1';
export const isBiometricEnabled = async () => (await getSetting('biometric_enabled')) === '1';

// Set / ganti PIN sekaligus mengaktifkan kunci.
export const setPin = async (pin: string) => {
  const h = await hashPin(pin);
  await setSetting('lock_pin', h);
  await setSetting('lock_enabled', '1');
};

export const verifyPin = async (pin: string): Promise<boolean> => {
  const stored = await getSetting('lock_pin');
  if (!stored) return false;
  const h = await hashPin(pin);
  return h === stored;
};

export const disableLock = async () => {
  await setSetting('lock_enabled', '0');
  await setSetting('biometric_enabled', '0');
  await setSetting('lock_pin', '');
};

export const setBiometricEnabled = async (v: boolean) =>
  setSetting('biometric_enabled', v ? '1' : '0');

// Apakah perangkat punya hardware biometrik & sudah terdaftar (sidik jari/wajah).
export const isBiometricAvailable = async (): Promise<boolean> => {
  try {
    const [hasHardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hasHardware && enrolled;
  } catch {
    return false;
  }
};

export const promptBiometric = async (): Promise<boolean> => {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Buka My Wallet',
      cancelLabel: 'Gunakan PIN',
      disableDeviceFallback: true,
    });
    return res.success;
  } catch {
    return false;
  }
};
