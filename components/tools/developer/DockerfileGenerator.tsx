"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { STACKS, buildDockerfile, buildDockerignore, defaultsFor, dockerCommands, dockerProblems, stackInfo, type DockerOptions, type PackageManager, type Stack } from "@/lib/tools/dockerfile.logic";
import { downloadBlob } from "../shared/canvas";
import { CopyButton, SegmentedControl } from "../shared/Workbench";

export function DockerfileGenerator() {
  const [o, setO] = useState<DockerOptions>(() => defaultsFor("node"));
  const set = <K extends keyof DockerOptions>(key: K, value: DockerOptions[K]) => setO((prev) => ({ ...prev, [key]: value }));

  const info = stackInfo(o.stack);
  const problems = useMemo(() => dockerProblems(o), [o]);
  const dockerfile = useMemo(() => (problems.length === 0 ? buildDockerfile(o) : ""), [problems, o]);
  const ignore = buildDockerignore(o.stack);
  const commands = problems.length === 0 ? dockerCommands(o) : "";
  const needsCommand = o.stack === "node" || o.stack === "python";

  return (
    <div className="wb">
      <div className="wbBar" role="toolbar" aria-label="Dockerfile options">
        <div className="wbGroup">
          <span className="wbLabel">Stack</span>
          <SegmentedControl<Stack> ariaLabel="Stack" value={o.stack} onChange={(s) => setO(defaultsFor(s))} options={STACKS.map((s) => ({ value: s.id, label: s.id === "static" ? "Static site" : s.id === "java" ? "Java" : s.label }))} />
        </div>
        <div className="wbGroup">
          <CopyButton text={dockerfile} label="Copy Dockerfile" />
          <button type="button" className="wbBtn" onClick={() => downloadBlob(new Blob([dockerfile], { type: "application/octet-stream" }), "Dockerfile")} disabled={!dockerfile}>
            <Icon name="fileText" size={15} /> Download
          </button>
        </div>
      </div>

      <div className="wbGrid">
        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="box" size={14} /> {info.label} settings
            </span>
          </div>
          <div className="wbPaneBody grid gap-3 p-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="dk-version" className="text-[0.82rem] font-semibold text-ink">
                {o.stack === "static" ? "nginx version" : `${info.label.split(" ")[0]} version`}
              </label>
              <select id="dk-version" className="input" value={o.version} onChange={(e) => set("version", e.target.value)}>
                {info.versions.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="dk-port" className="text-[0.82rem] font-semibold text-ink">
                Port the app listens on
              </label>
              <input id="dk-port" className="input tabular-nums" type="number" min={1} max={65535} value={o.port} onChange={(e) => set("port", e.target.value)} />
            </div>

            {needsCommand && (
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label htmlFor="dk-cmd" className="text-[0.82rem] font-semibold text-ink">
                  Start command
                </label>
                <input id="dk-cmd" className="input font-mono" value={o.command} onChange={(e) => set("command", e.target.value)} spellCheck={false} placeholder={info.defaultCommand} />
              </div>
            )}

            {o.stack === "node" && (
              <>
                <div className="flex flex-col gap-1">
                  <span className="text-[0.82rem] font-semibold text-ink">Package manager</span>
                  <SegmentedControl<PackageManager> ariaLabel="Package manager" value={o.packageManager} onChange={(v) => set("packageManager", v)} options={[{ value: "npm", label: "npm" }, { value: "yarn", label: "Yarn" }, { value: "pnpm", label: "pnpm" }]} />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="dk-build" className="text-[0.82rem] font-semibold text-ink">
                    Build command <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input id="dk-build" className="input font-mono" value={o.buildCommand} onChange={(e) => set("buildCommand", e.target.value)} spellCheck={false} placeholder="npm run build" />
                </div>
              </>
            )}

            {(o.stack === "static" || (o.stack === "node" && o.buildCommand.trim() !== "")) && (
              <div className="flex flex-col gap-1">
                <label htmlFor="dk-dir" className="text-[0.82rem] font-semibold text-ink">
                  {o.stack === "static" ? "Folder with your site" : "Folder the build creates"}
                </label>
                <input id="dk-dir" className="input font-mono" value={o.outputDir} onChange={(e) => set("outputDir", e.target.value)} spellCheck={false} placeholder="dist" />
              </div>
            )}

            {o.stack !== "java" && (
              <div className="flex flex-col gap-1">
                <label htmlFor="dk-health" className="text-[0.82rem] font-semibold text-ink">
                  Health check path <span className="font-normal text-muted">(optional)</span>
                </label>
                <input id="dk-health" className="input font-mono" value={o.healthPath} onChange={(e) => set("healthPath", e.target.value)} spellCheck={false} placeholder="/health" />
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="dk-name" className="text-[0.82rem] font-semibold text-ink">
                Image name
              </label>
              <input id="dk-name" className="input font-mono" value={o.imageName} onChange={(e) => set("imageName", e.target.value)} spellCheck={false} />
            </div>

            {o.stack !== "static" && (
              <label className="wbSwitch self-end rounded-lg border border-line bg-white px-2.5 py-2">
                <input type="checkbox" checked={o.nonRoot} onChange={(e) => set("nonRoot", e.target.checked)} />
                Run as a non-root user
              </label>
            )}
          </div>
        </div>

        <div className="wbPane">
          <div className="wbPaneHead">
            <span className="wbPaneTitle">
              <Icon name="code" size={14} /> Dockerfile
            </span>
            <span className="wbHint">save as Dockerfile, no extension</span>
          </div>
          <div className="wbPaneBody">
            {dockerfile ? (
              <pre className="wbCode" aria-label="Generated Dockerfile" data-testid="dk-output">
                {dockerfile}
              </pre>
            ) : (
              <div className="p-3" role="alert">
                <strong className="text-[0.88rem] text-danger">Fix these first</strong>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[0.85rem]">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {commands && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="bolt" size={14} /> Build and run
              </span>
              <CopyButton text={commands} label="Copy" />
            </div>
            <pre className="wbCode" style={{ height: "auto", maxHeight: 320 }} data-testid="dk-commands">
              {commands}
            </pre>
          </div>
          <div className="wbPane">
            <div className="wbPaneHead">
              <span className="wbPaneTitle">
                <Icon name="eraser" size={14} /> .dockerignore
              </span>
              <CopyButton text={ignore} label="Copy" />
            </div>
            <pre className="wbCode" style={{ height: "auto", maxHeight: 320 }} data-testid="dk-ignore">
              {ignore}
            </pre>
          </div>
        </div>
      )}

      <p className="wbHint">
        The files are starting points that follow common practice: small base images, dependencies installed before the code so Docker can reuse its cache, a multi-stage build where the build tools are not needed at run time, and a non-root user. Check that the file names match your project, for example package-lock.json for npm, requirements.txt for Python, go.mod for Go and pom.xml for Maven. Image versions change over time, so confirm the tags you pick exist on Docker Hub. Nothing you type is uploaded.
      </p>
    </div>
  );
}
