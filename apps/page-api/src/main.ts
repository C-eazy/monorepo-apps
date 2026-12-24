import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/api-exception.filter";
import { ApiResponseInterceptor } from "./common/api-response.interceptor";
import { setupSwagger } from "./common/setup-swagger";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  setupSwagger(app, {
    title: "page-api",
    description: "页面服务。登录会话 Cookie 为 ai_admin_studio_session。",
    cookieName: "ai_admin_studio_session",
  });
  const port = Number(process.env.PORT ?? 4300);
  await app.listen(port);
}

void bootstrap();
