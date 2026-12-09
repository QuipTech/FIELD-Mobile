import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { http } from '@/lib/http';

/** Machine Control → Devices: every tablet connected to a machine (`mc.view`). */

const device = z.object({
  id: z.string(),
  machine: z.object({
    id: z.string(),
    label: z.string(),
    manufacturer: z.string().nullish(),
    model: z.string().nullish(),
    site: z.string().nullish(),
  }),
  serialNumber: z.string().nullish(),
  online: z.boolean(),
  fieldId: z.string().nullish(),
});
export type McDevice = z.infer<typeof device>;

const list = z.object({ items: z.array(device) });

const POLL_MS = 10_000;

export function useDevices(enabled: boolean, polling: boolean) {
  return useQuery({
    queryKey: ['mc', 'devices'],
    enabled,
    staleTime: 0,
    refetchInterval: polling ? POLL_MS : false,
    queryFn: async () => list.parse(await http.get('/mc/devices')).items,
  });
}

/** Online first, filtered by machine, site, FIELD ID or serial. */
export function matchingDevices(devices: McDevice[], query: string) {
  const text = query.trim().toLowerCase();
  const digits = /^[\d\s-]+$/.test(text) ? text.replace(/[\s-]/g, '') : '';
  return devices
    .filter((d) => {
      if (!text) return true;
      if (digits && d.fieldId?.includes(digits)) return true;
      const m = d.machine;
      return [m.label, m.manufacturer, m.model, m.site, d.serialNumber]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(text));
    })
    .sort((a, b) => Number(b.online) - Number(a.online));
}
