import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./common/api-exception.filter";
import { ApiResponseInterceptor } from "./common/api-response.interceptor";
import { setupSwagger } from "./common/setup-swagger";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  setupSwagger(app, {
    title: "admin-api",
    description: "业务服务 API。登录会话 Cookie 为 ai_admin_client_session。",
    cookieName: "ai_admin_client_session",
  });
  const port = Number(process.env.PORT ?? 4600);
  await app.listen(port);
}

void bootstrap();
