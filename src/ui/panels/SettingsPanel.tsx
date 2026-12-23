import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { SEATS } from '../../engine'
import type { Settings } from '../../game/settings'
import { useCopy } from '../../i18n'
import { Button } from '../kit/Button'
import { Choice, Switch } from '../kit/Choice'
import { Field } from '../kit/Field'
import { Sheet } from '../kit/Sheet'

type Patch = (patch: Partial<Settings>) => void

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-2">
      <h3 className="mb-4 text-lead font-bold">{title}</h3>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  )
}

type SwitchKey = { [Key in keyof Settings]: Settings[Key] extends boolean ? Key : never }[keyof Settings]

function Switches({ keys, settings, patch }: { keys: SwitchKey[]; settings: Settings; patch: Patch }) {
  const copy = useCopy().settings
  return (
    <div>
      {keys.map((key) => (
        <Switch
          key={key}
          label={copy[key as keyof typeof copy] as string}
          checked={settings[key]}
          onChange={(checked) => patch({ [key]: checked })}
        />
      ))}
    </div>
  )
}

function Names({ settings, patch }: { settings: Settings; patch: Patch }) {
  const { names, settings: copy } = useCopy()
  return (
    <fieldset>
      <legend className="mb-2 text-small text-text-muted">{copy.names}</legend>
      <div className="flex gap-2">
        {SEATS.map((seat) => (
          <Field
            key={seat}
            name={`seat-${seat}`}
            aria-label={copy.nameFor(names[seat])}
            placeholder={names[seat]}
            value={settings.names[seat]}
            maxLength={14}
            autoComplete="off"
            onChange={(event) =>
              patch({ names: settings.names.map((name, index) => (index === seat ? event.target.value : name)) as Settings['names'] })
            }
          />
        ))}
      </div>
    </fieldset>
  )
}

const MAX_SEED = 0xffffffff
const isSeed = (text: string) => /^\d{1,10}$/.test(text) && Number(text) <= MAX_SEED

function DealNumber({ seed, onSeed }: { seed: number; onSeed: (seed: number) => void }) {
  const { settings: copy } = useCopy()
  const id = useId()
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [copied, setCopied] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    const wanted = text.trim()
    if (isSeed(wanted)) onSeed(Number(wanted))
    else setInvalid(true)
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="mb-2 block text-small text-text-muted">
        {copy.seed}
      </label>
      <div className="flex gap-2">
        <Field
          id={id}
          name="deal-number"
          inputMode="numeric"
          autoComplete="off"
          placeholder={String(seed)}
          value={text}
          aria-invalid={invalid}
          aria-describedby={`${id}-help`}
          className="numeric"
          onChange={(event) => {
            setText(event.target.value)
            setInvalid(false)
          }}
        />
        <Button type="submit">{copy.seedOpen}</Button>
        <Button
          onClick={() => navigator.clipboard.writeText(String(seed)).then(() => setCopied(true), () => setCopied(false))}
        >
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          {copy.seedCopy}
        </Button>
      </div>
      <p id={`${id}-help`} role="status" className={`mt-2 text-small ${invalid ? 'text-danger' : 'text-text-muted'}`}>
        {invalid ? copy.seedInvalid : copy.seedHelp}
      </p>
    </form>
  )
}

function ShortcutList() {
  const { settings: copy } = useCopy()
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-small">
      {copy.shortcutList.map(([key, meaning]) => (
        <div key={key} className="contents">
          <dt className="numeric rounded-[0.375rem] bg-surface-raised px-2 text-center shadow-ring">{key}</dt>
          <dd className="text-text-muted">{meaning}</dd>
        </div>
      ))}
    </dl>
  )
}

interface SettingsPanelProps {
  settings: Settings
  patch: Patch
  /** Null in an online room, where the host sets the rules and the server deals. */
  practice: PracticeControls | null
  onClose: () => void
}

interface PracticeControls {
  seed: number
  onSeed: (seed: number) => void
  onResetScores: () => void
}

const optionsFrom = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

type PatchProps = Pick<SettingsPanelProps, 'settings' | 'patch'>

function PracticeSettings({ settings, patch, seed, onSeed, onResetScores }: PatchProps & PracticeControls) {
  const { settings: copy, levels } = useCopy()
  return (
    <Group title={copy.game}>
      <Choice label={copy.level} value={settings.difficulty} options={optionsFrom(levels)} onChange={(difficulty) => patch({ difficulty })} />
      <div>
        <Switches keys={['allowDouble', 'openHand']} settings={settings} patch={patch} />
        <p className="text-small text-text-muted">{copy.nextDeal}</p>
      </div>
      <Choice label={copy.pace} value={settings.pace} options={optionsFrom(copy.paces)} onChange={(pace) => patch({ pace })} />
      <Names settings={settings} patch={patch} />
      <DealNumber seed={seed} onSeed={onSeed} />
      <Button className="self-start" onClick={onResetScores}>
        {copy.resetScores}
      </Button>
    </Group>
  )
}

const HELPERS: SwitchKey[] = ['autoPass', 'showCounter', 'smartPick', 'dragSelect', 'tips', 'shortcuts']

export function SettingsPanel({ settings, patch, practice, onClose }: SettingsPanelProps) {
  const { settings: copy } = useCopy()
  return (
    <Sheet title={copy.title} onClose={onClose}>
      {practice && <PracticeSettings settings={settings} patch={patch} {...practice} />}
      <Group title={copy.look}>
        <Choice
          label={copy.language}
          value={settings.lang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'zh', label: '中文' },
          ]}
          onChange={(lang) => patch({ lang })}
        />
        <Choice label={copy.cloth} value={settings.cloth} options={optionsFrom(copy.cloths)} onChange={(cloth) => patch({ cloth })} />
        <Switches keys={['sound', 'voice', 'reducedMotion', 'highContrast']} settings={settings} patch={patch} />
      </Group>
      <Group title={copy.help}>
        <Switches keys={practice ? ['takeBacks', ...HELPERS] : HELPERS} settings={settings} patch={patch} />
        {settings.shortcuts && <ShortcutList />}
      </Group>
    </Sheet>
  )
}
