import { useId, useState, type FormEvent } from 'react'
import { useCopy } from '../../i18n'
import { cleanName, NAME_LENGTH, type FinalRefusal } from '../../online/protocol'
import { openRoom } from '../../online/roomConnection'
import { codeFrom } from '../../online/roomLink'
import { Button } from '../kit/Button'
import { Field } from '../kit/Field'
import { EveningPage } from '../EveningPage'

interface DoorProps {
  /** The room someone invited you to, if you came by a link. */
  invitedTo: string | null
  name: string
  onName: (name: string) => void
  /** Why you are standing outside again, if a room turned you away. */
  refusal: FinalRefusal | null
  onEnter: (code: string) => void
  onBack: () => void
}

type Problem = { field: 'name' | 'code' | 'room'; text: string }

function ProblemLine({ id, problem, field }: { id: string; problem: Problem | null; field: Problem['field'] }) {
  return (
    <p id={id} role="status" className="text-small text-danger not-empty:mt-2">
      {problem?.field === field && problem.text}
    </p>
  )
}

/** Where you say who you are, then open a room or walk into a friend's. */
export function Door({ invitedTo, name, onName, refusal, onEnter, onBack }: DoorProps) {
  const { online, crash } = useCopy()
  const id = useId()
  const [codeText, setCodeText] = useState('')
  const [opening, setOpening] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(refusal ? { field: 'room', text: online.refusals[refusal] } : null)

  function stop(field: 'name' | 'code', text: string) {
    setProblem({ field, text })
    document.getElementById(`${id}-${field}`)?.focus()
  }

  function withName(go: () => void) {
    setProblem(null)
    if (cleanName(name)) go()
    else stop('name', online.needName)
  }

  const open = () =>
    withName(async () => {
      setOpening(true)
      const result = await openRoom()
      setOpening(false)
      if ('code' in result) onEnter(result.code)
      else setProblem({ field: 'room', text: online.failures[result.failure] })
    })

  const joinTyped = () =>
    withName(() => {
      const code = codeFrom(codeText)
      if (code) onEnter(code)
      else stop('code', online.badCode)
    })

  const submit = (go: () => void) => (event: FormEvent) => {
    event.preventDefault()
    go()
  }

  return (
    <EveningPage onBack={onBack}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,26rem)] lg:items-center lg:gap-16 lg:pt-10 short:grid-cols-2 short:gap-6">
        <div>
          <h1 className="text-title font-extrabold">{online.title}</h1>
          <p className="mt-4 max-w-md text-lead text-text-muted short:text-body">{online.pitch}</p>
        </div>
        <div className="flex flex-col gap-8 rounded-panel bg-surface/85 p-5 shadow-panel sm:p-6 short:gap-4 short:p-3">
          <form noValidate onSubmit={submit(invitedTo ? () => withName(() => onEnter(invitedTo)) : open)}>
            <label htmlFor={`${id}-name`} className="mb-2 block text-small text-text-muted">
              {online.yourName}
            </label>
            <Field
              id={`${id}-name`}
              name="nickname"
              autoComplete="nickname"
              maxLength={NAME_LENGTH}
              value={name}
              aria-invalid={problem?.field === 'name'}
              aria-describedby={`${id}-name-problem`}
              onChange={(event) => onName(event.target.value)}
            />
            <ProblemLine id={`${id}-name-problem`} problem={problem} field="name" />
            <Button type="submit" size="lg" variant="primary" disabled={opening} className="mt-4 w-full">
              {invitedTo ? online.joinRoom(invitedTo) : online.open}
            </Button>
            <ProblemLine id={`${id}-room-problem`} problem={problem} field="room" />
            {refusal === 'update_needed' && (
              <Button className="mt-3 w-full" onClick={() => location.reload()}>
                {crash.reload}
              </Button>
            )}
          </form>
          {invitedTo ? (
            <Button disabled={opening} onClick={open}>
              {online.open}
            </Button>
          ) : (
            <form noValidate onSubmit={submit(joinTyped)}>
              <label htmlFor={`${id}-code`} className="mb-2 block text-small text-text-muted">
                {online.haveCode}
              </label>
              <div className="flex gap-2">
                <Field
                  id={`${id}-code`}
                  name="room-code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder={online.codeExample}
                  value={codeText}
                  className="numeric"
                  aria-invalid={problem?.field === 'code'}
                  aria-describedby={`${id}-code-problem`}
                  onChange={(event) => setCodeText(event.target.value)}
                />
                <Button type="submit">{online.join}</Button>
              </div>
              <ProblemLine id={`${id}-code-problem`} problem={problem} field="code" />
            </form>
          )}
        </div>
      </div>
    </EveningPage>
  )
}
