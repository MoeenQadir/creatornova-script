/** Builds a Dockerfile, a .dockerignore and the build and run commands from a few choices. */

export type Stack = "node" | "python" | "go" | "java" | "static";
export type PackageManager = "npm" | "yarn" | "pnpm";

export interface StackInfo {
  id: Stack;
  label: string;
  versions: string[];
  defaultVersion: string;
  defaultPort: number;
  defaultCommand: string;
}

export const STACKS: StackInfo[] = [
  { id: "node", label: "Node.js", versions: ["20", "22", "24"], defaultVersion: "22", defaultPort: 3000, defaultCommand: "node server.js" },
  { id: "python", label: "Python", versions: ["3.11", "3.12", "3.13"], defaultVersion: "3.12", defaultPort: 8000, defaultCommand: "python app.py" },
  { id: "go", label: "Go", versions: ["1.23", "1.24", "1.25"], defaultVersion: "1.24", defaultPort: 8080, defaultCommand: "" },
  { id: "java", label: "Java (Maven)", versions: ["17", "21"], defaultVersion: "21", defaultPort: 8080, defaultCommand: "" },
  { id: "static", label: "Static website (nginx)", versions: ["1.27"], defaultVersion: "1.27", defaultPort: 80, defaultCommand: "" },
];

export interface DockerOptions {
  stack: Stack;
  version: string;
  port: string;
  /** The command that starts the app, such as "node server.js". */
  command: string;
  packageManager: PackageManager;
  /** Node only: a build step such as "npm run build". Leave blank for none. */
  buildCommand: string;
  /** Node and static: the folder the build writes, such as "dist". */
  outputDir: string;
  nonRoot: boolean;
  healthPath: string;
  imageName: string;
}

export function stackInfo(id: Stack): StackInfo {
  return STACKS.find((s) => s.id === id) ?? STACKS[0];
}

export function defaultsFor(id: Stack): DockerOptions {
  const s = stackInfo(id);
  return {
    stack: id,
    version: s.defaultVersion,
    port: String(s.defaultPort),
    command: s.defaultCommand,
    packageManager: "npm",
    buildCommand: "",
    outputDir: "dist",
    nonRoot: true,
    healthPath: "",
    imageName: "my-app",
  };
}

/** Split a command into words, keeping quoted parts together. Returns null when a quote is left open. */
export function splitCommand(text: string): string[] | null {
  const out: string[] = [];
  let cur = "";
  let quote: string | null = null;
  let has = false;
  for (const ch of text.trim()) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur !== "" || has) out.push(cur);
      cur = "";
      has = false;
    } else {
      cur += ch;
    }
  }
  if (quote) return null;
  if (cur !== "" || has) out.push(cur);
  return out;
}

const SAFE_PATH = /^[A-Za-z0-9._/-]+$/;
const IMAGE_NAME = /^[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*$/;

export function dockerProblems(o: DockerOptions): string[] {
  const out: string[] = [];
  const info = stackInfo(o.stack);
  if (!info.versions.includes(o.version)) out.push(`Pick one of the listed ${info.label} versions.`);
  const port = Number(o.port);
  if (o.port.trim() === "" || !Number.isInteger(port) || port < 1 || port > 65535) out.push("The port must be a whole number from 1 to 65535.");
  if (o.stack === "node" || o.stack === "python") {
    const words = splitCommand(o.command);
    if (words === null) out.push("The start command has a quote that is never closed.");
    else if (words.length === 0) out.push("Enter the command that starts your app, for example " + info.defaultCommand + ".");
  }
  if (o.stack === "node" && o.buildCommand.trim() !== "") {
    if (/[\r\n]/.test(o.buildCommand)) out.push("Write the build command on one line.");
    if (!SAFE_PATH.test(o.outputDir.trim()) || o.outputDir.trim().startsWith("/") || o.outputDir.includes("..")) out.push("The build folder must be a relative path such as dist or build.");
  }
  if (o.stack === "static" && (!SAFE_PATH.test(o.outputDir.trim()) || o.outputDir.trim().startsWith("/") || o.outputDir.includes(".."))) {
    out.push("The folder with your site must be a relative path such as dist, public or . for the current folder.");
  }
  if (o.healthPath.trim() !== "" && !/^\/[A-Za-z0-9._~/%-]*$/.test(o.healthPath.trim())) out.push("The health check path must start with / and have no spaces, for example /health.");
  if (!IMAGE_NAME.test(o.imageName.trim())) out.push("The image name can use lower-case letters, numbers, dots, dashes, underscores and slashes.");
  return out;
}

function cmdLine(words: string[]): string {
  return `CMD [${words.map((w) => JSON.stringify(w)).join(", ")}]`;
}

function nodeInstall(pm: PackageManager, prod: boolean): { copy: string; run: string; pre: string[] } {
  if (pm === "yarn") return { copy: "COPY package.json yarn.lock ./", run: prod ? "RUN yarn install --frozen-lockfile --production" : "RUN yarn install --frozen-lockfile", pre: [] };
  if (pm === "pnpm") return { copy: "COPY package.json pnpm-lock.yaml ./", run: prod ? "RUN pnpm install --frozen-lockfile --prod" : "RUN pnpm install --frozen-lockfile", pre: ["RUN corepack enable"] };
  return { copy: "COPY package*.json ./", run: prod ? "RUN npm ci --omit=dev" : "RUN npm ci", pre: [] };
}

function healthLine(o: DockerOptions, tool: "wget" | "python" | "node"): string[] {
  const path = o.healthPath.trim();
  if (path === "") return [];
  const url = `http://localhost:${Number(o.port)}${path}`;
  if (tool === "wget") return [`HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- ${url} || exit 1`];
  if (tool === "python") return [`HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD python -c "import urllib.request; urllib.request.urlopen('${url}')" || exit 1`];
  return [`HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD node -e "fetch('${url}').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"`];
}

/** The Dockerfile text. Call dockerProblems first. */
export function buildDockerfile(o: DockerOptions): string {
  const port = Number(o.port);
  const L: string[] = [];
  const words = splitCommand(o.command) ?? [];

  if (o.stack === "node") {
    const img = `node:${o.version}-alpine`;
    const build = o.buildCommand.trim();
    const dir = o.outputDir.trim().replace(/^\.\//, "").replace(/\/+$/, "");
    const full = nodeInstall(o.packageManager, false);
    const prod = nodeInstall(o.packageManager, true);
    if (build !== "") {
      L.push(`FROM ${img} AS build`, "WORKDIR /app", ...full.pre, full.copy, full.run, "COPY . .", `RUN ${build}`, "");
      L.push(`FROM ${img}`, "WORKDIR /app", "ENV NODE_ENV=production", ...prod.pre, prod.copy, prod.run, `COPY --from=build /app/${dir} ./${dir}`);
    } else {
      L.push(`FROM ${img}`, "WORKDIR /app", "ENV NODE_ENV=production", ...prod.pre, prod.copy, prod.run, "COPY . .");
    }
    if (o.nonRoot) L.push("USER node");
    L.push(`EXPOSE ${port}`, ...healthLine(o, "node"), cmdLine(words));
  } else if (o.stack === "python") {
    L.push(`FROM python:${o.version}-slim`, "WORKDIR /app", "ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1", "COPY requirements.txt ./", "RUN pip install --no-cache-dir -r requirements.txt", "COPY . .");
    if (o.nonRoot) L.push("RUN useradd --create-home app && chown -R app /app", "USER app");
    L.push(`EXPOSE ${port}`, ...healthLine(o, "python"), cmdLine(words));
  } else if (o.stack === "go") {
    L.push(`FROM golang:${o.version}-alpine AS build`, "WORKDIR /src", "COPY go.mod go.sum* ./", "RUN go mod download", "COPY . .", "RUN CGO_ENABLED=0 go build -o /out/app .", "");
    L.push("FROM alpine:3.20", "RUN apk add --no-cache ca-certificates", "COPY --from=build /out/app /usr/local/bin/app");
    if (o.nonRoot) L.push("RUN adduser -D app", "USER app");
    L.push(`EXPOSE ${port}`, ...healthLine(o, "wget"), 'ENTRYPOINT ["app"]');
  } else if (o.stack === "java") {
    L.push(`FROM maven:3.9-eclipse-temurin-${o.version} AS build`, "WORKDIR /src", "COPY pom.xml .", "RUN mvn -q dependency:go-offline", "COPY src ./src", "RUN mvn -q package -DskipTests", "");
    L.push(`FROM eclipse-temurin:${o.version}-jre`, "WORKDIR /app", "COPY --from=build /src/target/*.jar app.jar");
    if (o.nonRoot) L.push("RUN useradd --create-home app", "USER app");
    L.push(`EXPOSE ${port}`, 'ENTRYPOINT ["java", "-jar", "/app/app.jar"]');
  } else {
    const dir = o.outputDir.trim().replace(/\/+$/, "") || ".";
    L.push(`FROM nginx:${o.version}-alpine`, `COPY ${dir === "." ? "." : dir} /usr/share/nginx/html`, `EXPOSE ${port}`, ...healthLine(o, "wget"));
  }
  return L.join("\n") + "\n";
}

export function buildDockerignore(stack: Stack): string {
  const common = [".git", ".gitignore", "Dockerfile", ".dockerignore", ".env", ".env.*", "*.log", ".DS_Store", ".vscode", ".idea"];
  const extra: Record<Stack, string[]> = {
    node: ["node_modules", "npm-debug.log", "coverage"],
    python: ["__pycache__", "*.pyc", ".venv", "venv", ".pytest_cache"],
    go: ["bin", "vendor"],
    java: ["target", "*.iml"],
    static: ["node_modules"],
  };
  return [...extra[stack], ...common].join("\n") + "\n";
}

/** Docker commands to build and run the image. */
export function dockerCommands(o: DockerOptions): string {
  const name = o.imageName.trim();
  const port = Number(o.port);
  return `docker build -t ${name} .\ndocker run -p ${port}:${port} ${name}`;
}
