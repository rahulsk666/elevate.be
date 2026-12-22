import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  FRONTEND_URL: Joi.string().uri().required(),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  DATABASE_SSL: Joi.boolean().truthy('true').falsy('false').default(false),
  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRE_IN: Joi.string().default('1d'),
  REFRESH_JWT_SECRET: Joi.string().required(),
  REFRESH_JWT_EXPIRE_IN: Joi.string().default('7d'),
  OAUTH_CLIENT_ID: Joi.string().allow('').optional(),
  OAUTH_CLIENT_SECRET: Joi.string().allow('').optional(),
  OAUTH_CALLBACK_URL: Joi.string().allow('').optional(),
  GITHUB_CLIENT_ID: Joi.string().allow('').optional(),
  GITHUB_CLIENT_SECRET: Joi.string().allow('').optional(),
  GEMINI_API_KEY: Joi.string().allow('').optional(),
  GEMINI_MODEL: Joi.string().allow('').optional(),
  GEMINI_EMBEDDING_MODEL: Joi.string().allow('').optional(),
  SMTP_HOST: Joi.string().allow('').optional(),
  SMTP_PORT: Joi.number().optional(),
  SMTP_USER: Joi.string().allow('').optional(),
  SMTP_PASS: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().allow('').optional(),
}).unknown(true);
