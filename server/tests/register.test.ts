import { describe, expect, it, vi } from 'vitest';
import register from '../src/register';
import { permissionActionDefinitions } from '../src/permissions';

function strapiWith(registerMany: (...args: unknown[]) => Promise<void>) {
  const error = vi.fn();
  const strapi = {
    service: (uid: string) => {
      expect(uid).toBe('admin::permission');
      return { actionProvider: { registerMany } };
    },
    log: { error },
  };
  return { strapi: strapi as any, error };
}

describe('register', () => {
  it('registers every permission action and waits for it to finish', async () => {
    let finished = false;
    const registerMany = vi.fn(async () => {
      await Promise.resolve();
      finished = true;
    });
    const { strapi, error } = strapiWith(registerMany);

    await register({ strapi });

    expect(registerMany).toHaveBeenCalledWith(permissionActionDefinitions);
    expect(finished).toBe(true);
    expect(error).not.toHaveBeenCalled();
  });

  /**
   * `registerMany` is async in Strapi 5 and validates actions before registering any. A
   * rejection must land in the plugin's own error log, not escape as an unhandled rejection.
   */
  it('logs an async registration failure instead of letting it escape', async () => {
    const failure = new Error('Duplicated item key: plugin::strapi-import-export.read-config');
    const { strapi, error } = strapiWith(() => Promise.reject(failure));

    await expect(register({ strapi })).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]?.[1]).toBe(failure);
  });
});
