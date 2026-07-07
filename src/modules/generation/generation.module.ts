import { Module } from '@nestjs/common';
import { DocxRendererService } from './docx-renderer.service';
import { GenerationService } from './generation.service';
import { GotenbergService } from './gotenberg.service';
import { WatermarkService } from './watermark.service';

@Module({
  providers: [GenerationService, DocxRendererService, GotenbergService, WatermarkService],
  exports: [GenerationService],
})
export class GenerationModule {}
