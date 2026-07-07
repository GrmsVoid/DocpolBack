import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env.schema';
import { AiModule } from '../ai/ai.module';
import { BillingModule } from '../billing/billing.module';
import { EMBEDDINGS_PROVIDER } from './embeddings/embeddings.provider';
import { FakeEmbeddingsProvider } from './embeddings/fake-embeddings.provider';
import { OpenRouterEmbeddingsProvider } from './embeddings/openrouter-embeddings.provider';
import { ManualController } from './manual.controller';
import { ManualService } from './manual.service';

/**
 * Chat del Manual (M11): RAG sobre `manual_chunks` (pgvector). Reutiliza el LLM del
 * AiModule (LLM_PROVIDER) para la generación y un proveedor de embeddings propio para
 * la recuperación. Ambos degradan a "fake" offline si no hay clave.
 */
@Module({
  imports: [BillingModule, AiModule],
  controllers: [ManualController],
  providers: [
    ManualService,
    {
      // Embeddings reales solo si hay clave + modelo; si no, fake (offline, determinista).
      provide: EMBEDDINGS_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('OPENROUTER_API_KEY', { infer: true });
        const model = config.get('OPENROUTER_EMBEDDING_MODEL', { infer: true });
        if (key && model) {
          return new OpenRouterEmbeddingsProvider(key, model, config.get('APP_URL', { infer: true }));
        }
        return new FakeEmbeddingsProvider();
      },
    },
  ],
})
export class ManualModule {}
