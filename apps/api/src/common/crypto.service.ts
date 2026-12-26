import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { decryptSecret, encryptSecret, type EncryptedPayload } from '@hammock/security';

@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);

  constructor(private readonly config: ConfigService) {}

  private key(): string {
    const key = this.config.get<string>('APP_ENCRYPTION_KEY');
    if (!key) {
      throw new InternalServerErrorException(
        'APP_ENCRYPTION_KEY no está configurada. Los secretos de integraciones y MFA no pueden cifrarse.',
      );
    }
    return key;
  }

  encrypt(value: string): EncryptedPayload & { serialized: string } {
    const payload = encryptSecret(value, this.key());
    return { ...payload, serialized: JSON.stringify(payload) };
  }

  decrypt(payload: EncryptedPayload): string {
    return decryptSecret(payload, this.key());
  }

  decryptSerialized(serialized: string): string {
    try {
      return this.decrypt(JSON.parse(serialized) as EncryptedPayload);
    } catch (error) {
      this.logger.error('No se pudo descifrar el secreto almacenado');
      throw new InternalServerErrorException('Secreto cifrado inválido o clave de cifrado distinta');
    }
  }
}
