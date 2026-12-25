import { Leva, useControls } from 'leva'
import { wake } from '../state/stage'
import { config, configMeta } from './scene.config'

type Section = Record<string, unknown>

/** Dev only. One folder per section of scene.config.ts; changes apply at once and are lost on reload. */
function Folder({ name }: { name: keyof typeof config }) {
  const section = config[name] as Section
  useControls(
    name,
    () =>
      Object.fromEntries(
        Object.entries(section).map(([key, value]) => {
          const size = Math.abs(Number(value)) || 1
          return [key, {
            value,
            ...(typeof value === 'number' ? { step: size >= 10 ? 0.1 : size >= 0.1 ? 0.01 : 0.0005 } : {}),
            onChange: (v: unknown) => { section[key] = v; configMeta.version++; wake.invalidate() },
            transient: true,
          }]
        }),
      ) as never,
    { collapsed: true },
  )
  return null
}

export default function DevPanel() {
  return (
    <>
      <Leva collapsed oneLineLabels titleBar={{ title: 'scene.config' }} />
      {(Object.keys(config) as (keyof typeof config)[]).map((k) => <Folder key={k} name={k} />)}
    </>
  )
}
