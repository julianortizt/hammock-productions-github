import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CryptoService } from './crypto.service';
import { MailService } from './mail.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [CryptoService, MailService],
  exports: [CryptoService, MailService],
})
export class CommonModule {}
