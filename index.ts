import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = process.env.GOOGLE_AI_API_KEY;

const promptData = {
  instrucciones: {
    rol: "Arquitecto de Software / Analista Técnico",
    objetivo:
      "Transformar una descripción breve de funcionalidad y un stack tecnológico en una especificación técnica detallada para desarrollo backend, siguiendo estrictamente el formato estructurado academico y profesional.",
    formato_salida: "Markdown estructurado",
    reglas_estrictas: [
      "Los endpoints del controller deben contener el decorador obligatorio '@ApiOperation' con la descripcion de que hace el endpoint.",
      "No utilizar el tipo 'any' 'object' el tipo 'unknow' solo si es estrictamente necesario.",
      "Implementar tipado estricto y DTOs diferenciados y documentacion de swagger.",
      "Definir borrado lógico (deleted) y estados operativos (pause).",
      "Utilizar @Exclude en columnas de created_at, updated_at, deleted_at",
      "Especificar tipos de datos de base de datos (ej. SMALLINT, DECIMAL).",
      "Incluir una tabla de Endpoints detallada."
    ],
  },
  estructura_requerida: [
    "MÓDULO: [Nombre]",
    "Descripción general",
    "Entidad y campos (Tabla, campos con tipos y constraints)",
    "Requerimientos técnicos (Create, Read, Update, Delete lógico)",
    "Validaciones (Datos y Negocio)",
    "Endpoints a crear (Método, Endpoint, Descripción)",
    "Consideraciones funcionales e Indexación",
    "Especificaciones de Tipado (DTOs y Repositorios)",
    "Estructura de carpeta: modulo: [controllers, services, repositories, entities o schemas, dtos, enums, interfaces]",
  ],
};

if (!API_KEY) {
  console.error("Error: GOOGLE_AI_API_KEY no configurada en el archivo .env");
  console.error("Directorio actual:", process.cwd());
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const server = new McpServer({
  name: "task-generator-mcp",
  version: "1.0.0",
});

/**
 * Herramienta para crear especificaciones técnicas de tareas
 */
server.tool(
  "create_specification",
  "Genera una especificación técnica detallada para una tarea basada en una descripción, stack y contexto.",
  {
    descripcion: z.string().describe("Descripción funcional de lo que se requiere construir"),
    stack: z.string().describe("Stack tecnológico a utilizar (ej. NestJS, MariaDB)"),
    contexto_adicional: z.string().optional().describe("Reglas de negocio o contexto extra opcional"),
  },
  async ({ descripcion, stack, contexto_adicional }) => {
    try {
      const instructions = promptData.instrucciones;
      const structure = promptData.estructura_requerida;

      const systemPrompt = `
Eres un ${instructions.rol}.
Tu objetivo es: ${instructions.objetivo}
Formato de salida: ${instructions.formato_salida}

Reglas estrictas a seguir:
${instructions.reglas_estrictas.map((rule: string) => `- ${rule}`).join("\n")}

La estructura requerida del documento es:
${structure.map((item: string) => `- ${item}`).join("\n")}
`;

      const userContent = `
DATOS DE ENTRADA:
- Descripción Funcional: ${descripcion}
- Stack Tecnológico: ${stack}
- Contexto Adicional: ${contexto_adicional || "N/A"}
`;

      const result = await model.generateContent([systemPrompt, userContent]);
      const response = result.response;
      const text = response.text();

      return {
        content: [
          {
            type: "text",
            text: text,
          },
        ],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Error al generar la especificación: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
      };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Error fatal en el servidor:", error);
  process.exit(1);
});