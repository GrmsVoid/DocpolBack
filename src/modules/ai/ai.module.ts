import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env.schema';
import { BillingModule } from '../billing/billing.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { FakeLlmProvider } from './llm/fake.provider';
import { LLM_PROVIDER } from './llm/llm.provider';
import { OpenRouterProvider } from './llm/openrouter.provider';
import { TokenizerService } from './tokenizer.service';

// Modelo por defecto en OpenRouter si no se especifica OPENROUTER_PRIMARY_MODEL.
const DEFAULT_MODEL = 'anthropic/claude-3.5-sonnet';

@Module({
  imports: [BillingModule],
  controllers: [AiController],
  providers: [
    AiService,
    TokenizerService,
    {
      // Selección por env: con clave → OpenRouter real; sin clave → fake (offline).
      provide: LLM_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const key = config.get('OPENROUTER_API_KEY', { infer: true });
        if (key) {
          const model = config.get('OPENROUTER_PRIMARY_MODEL', { infer: true }) || DEFAULT_MODEL;
          return new OpenRouterProvider(key, model, config.get('APP_URL', { infer: true }));
        }
        return new FakeLlmProvider();
      },
    },
  ],
  exports: [AiService, TokenizerService, LLM_PROVIDER],
})
export class AiModule {}
