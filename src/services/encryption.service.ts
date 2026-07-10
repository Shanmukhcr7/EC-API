import CryptoJS from 'crypto-js';
import { config } from '../config/config';

export class EncryptionService {
  private static key = CryptoJS.enc.Base64.parse(config.ENCRYPTION_KEY);
  private static iv = CryptoJS.enc.Base64.parse(config.ENCRYPTION_IV);

  public static encrypt(value: string): string {
    if (!value) return value;
    const encrypted = CryptoJS.AES.encrypt(value, this.key, {
      iv: this.iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });
    return encrypted.toString();
  }
}
