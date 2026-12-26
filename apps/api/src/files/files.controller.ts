import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/auth.types';
import { FilesService, MAX_FILE_BYTES } from './files.service';

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get()
  @RequirePermissions('file:read')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.filesService.list(user);
  }

  @Post()
  @RequirePermissions('file:write')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES } }))
  upload(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Express.Multer.File) {
    return this.filesService.upload(user, file);
  }

  @Get(':id/download')
  @RequirePermissions('file:read')
  download(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Res() res: Response) {
    return this.filesService.download(user, id, res);
  }

  @Delete(':id')
  @RequirePermissions('file:write')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.filesService.remove(user, id);
  }
}
