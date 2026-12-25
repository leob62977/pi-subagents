import { expect, it, vi } from "vitest";
import subagents from "../src/index.js";
import { ctx, hermeticDir, makePi } from "./helpers/boot-extension.js";

it("binds a host once to the native tools of each activation", async () => {
  const tmp = hermeticDir();
  const a = makePi();
  const b = makePi();
  const context = ctx();
  const host = {
    authorize: vi.fn(() => { throw new Error("denied by host"); }),
    authorizeResume: vi.fn(),
    prepare: vi.fn(),
    dispose: vi.fn(),
  };
  try {
    subagents(a.pi);
    subagents(b.pi);
    const key = Symbol.for("pi-subagents:bind-host:v1");
    const tool = a.tools.get("Agent");
    const binding = tool[key](host);
    const other = b.tools.get("Agent")[key]({ ...host, dispose: vi.fn() });
    expect(binding.manager).not.toBe(other.manager);
    expect(binding.pi).toBe(a.pi);
    expect(binding.supportsResourceIsolation).toBe(true);
    expect(Object.getOwnPropertyDescriptor(tool, key)?.enumerable).toBe(false);
    expect(() => tool[key](host)).toThrow("already bound");
    expect(() => binding.manager.spawn(a.pi, context, "Explore", "test", { description: "test" })).toThrow("denied by host");
    expect(binding.manager.listAgents()).toHaveLength(0);
    expect(host.prepare).not.toHaveBeenCalled();
    await a.lifecycle.get("session_shutdown")({ reason: "quit" }, context);
    expect(host.dispose).toHaveBeenCalledOnce();
    expect(binding.manager.host).toBeUndefined();
    expect(other.manager.host).toBeDefined();
    await b.lifecycle.get("session_shutdown")({ reason: "quit" }, context);
  } finally {
    tmp.restore();
  }
});
