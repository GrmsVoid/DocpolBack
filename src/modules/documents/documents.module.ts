import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { GenerationModule } from '../generation/generation.module';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { ConformityValidator } from './domain/conformity-validator';
import { CorrelativeService } from './domain/correlative.service';

@Module({
  imports: [BillingModule, GenerationModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, CorrelativeService, ConformityValidator],
  exports: [DocumentsService],
})
export class DocumentsModule {}
