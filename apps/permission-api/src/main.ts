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
    title: "permission-api",
    description: "设计器权限服务。Studio 不直连这里，由 page-api 代理。",
  });
  const port = Number(process.env.PORT ?? 4400);
  await app.listen(port);
}

void bootstrap();
