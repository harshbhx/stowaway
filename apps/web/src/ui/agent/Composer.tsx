// The question box on Ask, docked at the foot of the conversation: the question, who answers (the built-in planner or a
// Claude model), the visitor's place (added to a question that names none, and easy to take off), settings for whose
// key pays, dictation, and send or stop. The visitor's own key sits in the box's drawer whenever it is the one in use.
// Under it, the keys that work here and the agent's limits.
import type { Ref } from "react";
import { Button } from "@astryxdesign/core/Button";
import { ChatComposer, ChatComposerInput, ChatDictationButton, useChatDictation, type ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Popover } from "@astryxdesign/core/Popover";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { KeyIcon, Pin } from "../icons";

export const PLANNER = "planner";

export interface ComposerProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  onStop: () => void;
  busy: boolean;
  disabled: boolean;
  inputRef: Ref<ChatComposerInputHandle>;
  /** who answers: PLANNER or a model id */
  answerer: string;
  onAnswerer: (v: string) => void;
  models: { id: string; label: string; note: string }[];
  /** Claude runs on the site's key */
  siteOn: boolean;
  /** the site's key is set up at all (so the visitor may choose their own instead) */
  siteAvailable: boolean;
  ownKey: boolean;
  onOwnKey: (v: boolean) => void;
  apiKey: string;
  onApiKey: (v: string) => void;
  remember: boolean;
  onRemember: (v: boolean) => void;
  /** the visitor's place, and whether it is added to questions that name none */
  place: string | null;
  placeOn: boolean;
  onPlaceOn: (v: boolean) => void;
  status: string;
}

export function Composer(p: ComposerProps) {
  const dictation = useChatDictation({ onTranscript: (t, final) => final && p.onChange(p.value.trim() ? `${p.value.trim()} ${t}` : t) });
  const claude = p.answerer !== PLANNER;
  const keyOk = /^sk-ant-/.test(p.apiKey.trim());
  const placeholder = p.place && p.placeOn ? `Ask about ${p.place}, a species or a year` : "Ask about a place, a species or a year";
  const settings = (
    <VStack gap={3}>
      <Text type="body" weight="semibold">Who pays for Claude</Text>
      {p.siteAvailable ? (
        <>
          <Text type="supporting" color="secondary">Claude runs on the site's Anthropic key: nothing to set up. Your question and the compact results of the tools it calls go to Anthropic through the site's server route, which logs nothing. Answers are cached for 7 days, so a repeated question is answered at once. The graph and every tool stay in this tab.</Text>
          <Switch label="Use my own Anthropic key" value={p.ownKey} onChange={p.onOwnKey} size="sm" />
        </>
      ) : (
        <Text type="supporting" color="secondary">Claude isn't set up on this site's key right now, so it needs your own Anthropic key, typed into the question box. It goes from this tab straight to api.anthropic.com and nowhere else, not even to this site. Or pick the built-in planner, which needs no key and no model.</Text>
      )}
      <Text type="supporting" color="secondary">The built-in planner reads your question for a place, a species, a year and a group, calls the same tools Claude would, and writes the answer from their rows.</Text>
    </VStack>
  );
  return (
    <div className="ask-dock">
      <ChatComposer
        value={p.value}
        onChange={p.onChange}
        onSubmit={p.onSubmit}
        onStop={p.onStop}
        isStopShown={p.busy}
        isDisabled={p.disabled}
        placeholder={placeholder}
        drawer={
          claude && !p.siteOn ? (
            <div className="ask-key">
              <TextInput label="Anthropic API key" type="password" size="sm" value={p.apiKey} onChange={(v) => p.onApiKey(v)} placeholder="sk-ant-…" autoComplete="off" hasSpellCheck={false} width="100%" status={p.apiKey && !keyOk ? { type: "error", message: "Anthropic keys start with sk-ant-" } : undefined} />
              <Switch label="Keep it until this tab closes" value={p.remember} onChange={p.onRemember} size="sm" />
              <Text type="supporting" color="secondary">Your key goes from this tab straight to api.anthropic.com, nowhere else. Usage is billed to your Anthropic account.</Text>
            </div>
          ) : undefined
        }
        input={<ChatComposerInput handleRef={p.inputRef} label="Your question" value={p.value} onChange={p.onChange} onSubmit={p.onSubmit} isDisabled={p.disabled} placeholder={placeholder} maxRows={6} />}
        footerActions={
          <div className="ask-dock-left">
            <Selector
              label="Who answers"
              isLabelHidden
              size="sm"
              variant="ghost"
              placement="above"
              value={p.answerer}
              onChange={p.onAnswerer}
              options={[{ value: PLANNER, label: "Built-in planner", description: "no key, no model" }, ...p.models.map((m) => ({ value: m.id, label: m.label, description: p.siteOn ? `${m.note}, on the site's key` : `${m.note}, with your key` }))]}
            />
            {p.place && (p.placeOn ? (
              <Token size="sm" label={p.place} icon={<Icon icon={Pin} size="xsm" />} description="Your place, added to a question that names none" onRemove={() => p.onPlaceOn(false)} />
            ) : (
              <Button size="sm" variant="ghost" label={`Add ${p.place}`} tooltip="Add your place to questions that name none" icon={<Icon icon={Pin} size="sm" />} onClick={() => p.onPlaceOn(true)} />
            ))}
          </div>
        }
        sendActions={
          <>
            <Popover label="Who pays for Claude" content={settings} placement="above" alignment="end" width={340} padding={4}>
              <IconButton label="Who pays for Claude" tooltip="Who pays for Claude" variant="ghost" size="sm" icon={<Icon icon={KeyIcon} />} />
            </Popover>
            <ChatDictationButton dictation={dictation} size="sm" label="Ask by voice" />
          </>
        }
      />
      <div className="ask-dock-foot">
        <div role="status" className="ask-status">{p.status}</div>
        <p className="ask-scope">Answers come only from STOWAWAY's records and can be wrong: check the lookups shown with each.</p>
        <span className="ask-keys" aria-hidden="true"><Kbd keys="Enter" /> ask <Kbd keys="Shift+Enter" /> new line <Kbd keys="/" /> focus{p.busy && <> <Kbd keys="Esc" /> stop</>}</span>
      </div>
    </div>
  );
}
