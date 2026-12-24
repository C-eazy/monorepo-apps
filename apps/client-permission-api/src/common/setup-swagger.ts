import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

type SwaggerOptions = {
  title: string;
  description: string;
};

export function setupSwagger(app: INestApplication, options: SwaggerOptions) {
  const builder = new DocumentBuilder()
    .setTitle(options.title)
    .setDescription(
      `${options.description}\n\n成功和失败响应都会包在 \`{ code, msg, data, requestId, requestTime }\` 里。\`code\` 为 \`0\` 表示成功。`,
    )
    .setVersion("0.0.1");

  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, builder.build()), {
    customSiteTitle: `${options.title} 文档`,
    jsonDocumentUrl: "docs-json",
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
