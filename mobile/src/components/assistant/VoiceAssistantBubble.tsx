import React, { useEffect, useRef, useState } from "react";
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import * as Speech from "expo-speech";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { deviceFile, useAndroidKeyboardInset, type DeviceFile } from "@/dom/platform";
import { useLocation, useNavigate } from "@/dom/router";
import { processAssistantCommand } from "../../api/client";
import { useToast } from "../ui/toast";
import { formatTime } from "../../lib/format";
import type { AssistantAction } from "../../types";
import { Div, Form, H3, Button as HButton, Input as HInput, P, Span } from "@/dom/dom";
import type { ElementHandle } from "@/dom/dom";

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  action?: AssistantAction;
  actions?: AssistantAction[];
  timestamp: string;
}

export default function VoiceAssistantBubble() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hi! I'm the VETeran assistant, your voice & command assistant. Speak or type commands like 'add a dog named Max and set a checkup reminder for him tomorrow' or 'take me to my pets'.",
      timestamp: formatTime(new Date()),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  // Ref hooks to prevent stale closure values in async event callbacks
  const inputTextRef = useRef(inputText);
  const liveTranscriptRef = useRef("");
  const chatBottomRef = useRef<ElementHandle>(null);
  // The phone's recorder replaces MediaRecorder; it writes an .m4a file that
  // the backend's Whisper transcribes exactly as it did the browser's webm.
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Keeps the chat's text box above the keyboard on Android (see platform.ts).
  const keyboardInset = useAndroidKeyboardInset();
  // On some Android versions the bottom safe area already contains the open
  // keyboard. Adding the keyboard again lifted the chat twice its height, off
  // the top of the screen, so it is only added when it is not in there yet.
  const bottomGap =
    keyboardInset > 0 && insets.bottom >= keyboardInset ? insets.bottom : insets.bottom + keyboardInset;

  useEffect(() => {
    inputTextRef.current = inputText;
  }, [inputText]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (isOpen) {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, isOpen]);

  // Speech synthesis helper (the device's text-to-speech voice).
  const speakText = (text: string) => {
    if (!ttsEnabled) return;
    try {
      void Speech.stop();
      setTimeout(() => {
        Speech.speak(text, { language: "en-US", rate: 1.0, pitch: 1.0 });
      }, 60);
    } catch (e) {
      console.warn("Speech synthesis error", e);
    }
  };

  const handleProcessResponse = (
    userText: string,
    response_text: string,
    actions?: AssistantAction[],
    action?: AssistantAction
  ) => {
    const allActions = actions && actions.length > 0 ? actions : action ? [action] : [];
    const timeStr = formatTime(new Date());

    if (userText) {
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: "user",
          text: userText,
          timestamp: timeStr,
        },
      ]);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Math.random().toString(),
        sender: "assistant",
        text: response_text,
        action: allActions[0],
        actions: allActions,
        timestamp: timeStr,
      },
    ]);

    speakText(response_text);
    toast(response_text, "info");

    // Navigate to the target route if any action specifies navigation
    let targetRoute: string | null = null;
    for (let i = allActions.length - 1; i >= 0; i--) {
      if (allActions[i].nav_target) {
        targetRoute = allActions[i].nav_target;
        break;
      }
    }

    if (targetRoute) {
      setTimeout(() => {
        navigate(targetRoute!);
      }, 700);
    }
  };

  const submitCommand = async (audioBlob?: DeviceFile | null, textContent?: string) => {
    const queryText = textContent !== undefined ? textContent : inputTextRef.current;
    if (!audioBlob && (!queryText || !queryText.trim())) return;
    setIsProcessing(true);

    try {
      const res = await processAssistantCommand(audioBlob, queryText?.trim() || undefined);
      const userDisplay = res.transcript || queryText?.trim() || "Voice command";
      handleProcessResponse(
        userDisplay,
        res.response_text,
        res.actions,
        res.action
      );
    } catch (err: any) {
      const errorMsg = err.message || "Failed to process command. Please try again.";
      toast(errorMsg, "error");
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: "assistant",
          text: "Sorry, I had trouble processing that request.",
          timestamp: formatTime(new Date()),
        },
      ]);
    } finally {
      setIsProcessing(false);
      setInputText("");
      liveTranscriptRef.current = "";
    }
  };

  // Start Voice Recording
  const startRecording = async () => {
    liveTranscriptRef.current = "";
    setInputText("");
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        toast("Microphone access permission denied or unavailable.", "error");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
    } catch (err) {
      setIsRecording(false);
      toast("Microphone access permission denied or unavailable.", "error");
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch (e) {
      // Already stopped.
    }
    const uri = recorder.uri;
    const finalRecordedText = liveTranscriptRef.current || inputTextRef.current;
    const audio = uri ? deviceFile(uri, uri.split("/").pop() || "recording.m4a") : null;
    void submitCommand(audio, finalRecordedText.trim() || undefined);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    submitCommand(null, inputText.trim());
  };

  /*
   * Out of the way on the symptom checker, on phones.
   *
   * A floating control anchored to the bottom-right corner sits on top of
   * whatever is behind it, and on a 390px viewport that is answer chips, the
   * validation message under a question, and the Back/Continue row. On a form
   * someone is filling in about a sick animal, an assistant launcher is not
   * worth a single obscured answer. It stays on every other page, and returns
   * here at `sm` and above where there is room beside the content.
   */
  const hideOnMobile = location.pathname.startsWith("/symptom-check");

  return (
    <Div
      /*
        z-40, not z-9999.
        At 9999 this floated above everything including open dialogs, which sit
        at z-50 — so on a phone the launcher covered the bottom-right corner of
        every modal, which is exactly where their Save, Confirm and Delete
        buttons are. An assistant that blocks the button you opened the dialog
        to press is worse than no assistant.
        Below the dialogs and above the page: the header is also z-40 but lives
        at the opposite end of the screen, so the two never meet.
      */
      className={`fixed bottom-6 right-6 z-40 flex-col items-end ${
        hideOnMobile ? "hidden sm:flex" : "flex"
      }`}
      // Keeps the launcher clear of the home indicator on notched phones.
      style={{ marginBottom: bottomGap }}
    >
      {/* Floating Chat Modal */}
      {isOpen && (
        <Div style={{ width: Math.min(384, window.width - 32), height: Math.min(520, window.height - insets.top - bottomGap - 140) }} className="mb-4 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10 transition-all duration-200 ease-out">
          {/* Header */}
          <Div className="flex items-center justify-between bg-gradient-to-r from-primary-600 to-teal-600 px-4 py-3 text-white">
            <Div className="flex items-center gap-3">
              <Div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/20 font-bold backdrop-blur">
                <Span>🤖</Span>
                <Span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-primary-600" />
              </Div>
              <Div>
                <H3 className="text-sm font-semibold leading-tight">VETeran Voice Assistant</H3>
                <P className="text-xs text-primary-100">Live Voice & Whisper API</P>
              </Div>
            </Div>

            <Div className="flex items-center gap-1">
              <HButton
                type="button"
                onClick={() => setTtsEnabled((prev) => !prev)}
                title={ttsEnabled ? "Mute Voice Response" : "Enable Voice Response"}
                className={`rounded-lg p-1.5 transition ${
                  ttsEnabled ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10"
                }`}
              >
                {ttsEnabled ? "🔊" : "🔇"}
              </HButton>
              <HButton
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
              >
                ✕
              </HButton>
            </Div>
          </Div>

          {/* Chat Messages */}
          <Div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.map((msg) => (
              <Div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <Div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                    msg.sender === "user"
                      ? "bg-primary-600 text-white rounded-br-none"
                      : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-none"
                  }`}
                >
                  <P className="whitespace-pre-wrap leading-relaxed">{msg.text}</P>

                  {/* Action Summary Pills for Multi-Action Support */}
                  {(() => {
                    const displayedActions = (
                      msg.actions || (msg.action ? [msg.action] : [])
                    ).filter((a) => a.action_type !== "general_reply");
                    if (displayedActions.length === 0) return null;
                    return (
                      <Div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2 text-xs font-medium text-primary-700">
                        {displayedActions.map((act, idx) => (
                          <Div key={idx} className="flex flex-wrap items-center gap-1.5">
                            <Span className="rounded bg-primary-50 px-2 py-0.5 border border-primary-100">
                              ⚡ {act.summary}
                            </Span>
                            {act.nav_target && (
                              <Span className="text-slate-500">→ {act.nav_target}</Span>
                            )}
                          </Div>
                        ))}
                      </Div>
                    );
                  })()}
                </Div>
                <Div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
                  <Span>{msg.timestamp}</Span>
                  {msg.sender === "assistant" && (
                    <HButton
                      type="button"
                      onClick={() => speakText(msg.text)}
                      title="Replay Voice Confirmation"
                      className="text-slate-400 hover:text-primary-600 transition"
                    >
                      🔊
                    </HButton>
                  )}
                </Div>
              </Div>
            ))}

            {isProcessing && (
              <Div className="flex items-center gap-2 rounded-xl bg-white p-3 text-xs text-slate-500 border border-slate-200 shadow-sm w-fit">
                <Div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-600 border-t-transparent" />
                <Span>Thinking & processing action...</Span>
              </Div>
            )}
            <Div ref={chatBottomRef} />
          </Div>

          {/* Quick Command Chips */}
          <Div className="border-t border-slate-100 bg-white px-3 py-2">
            <Div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
              <HButton
                type="button"
                onClick={() =>
                  submitCommand(
                    null,
                    "add a dog named Max and set a checkup reminder for him tomorrow at 2pm"
                  )
                }
                className="whitespace-nowrap rounded-full bg-primary-50 px-3 py-1 font-medium text-primary-700 border border-primary-200 hover:bg-primary-100 transition"
              >
                🐾+📅 Add Max & Set Event
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "create me a calendar event for jan 6 at 12.30")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                📅 Jan 6 Event
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "add a dog named Max")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                🐾 Add Pet Max
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "take me to symptom checker")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                🩺 Symptom Checker
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "open the new owner guide")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                📖 Owner Guide
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "view my appointments")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                🏥 Appointments
              </HButton>
              <HButton
                type="button"
                onClick={() => submitCommand(null, "take me to my pets")}
                className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-slate-700 hover:bg-primary-50 hover:text-primary-700 transition"
              >
                📋 My Pets
              </HButton>
            </Div>
          </Div>

          {/* Input Footer */}
          <Div className="border-t border-slate-200 bg-white p-3">
            <Form onSubmit={handleTextSubmit} className="flex items-center gap-2">
              <HInput
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={isRecording ? "Listening to your voice..." : "Type or speak command..."}
                disabled={isProcessing}
                className={`flex-1 rounded-xl border px-3.5 py-2 text-sm focus:outline-none transition ${
                  isRecording
                    ? "border-rose-400 bg-rose-50 text-rose-900 ring-2 ring-rose-300"
                    : "border-slate-300 focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                }`}
              />

              {/* Voice Recording Button */}
              <HButton
                type="button"
                onClick={isRecording ? () => void stopRecording() : () => void startRecording()}
                disabled={isProcessing}
                title={isRecording ? "Stop Recording & Send" : "Click to Speak"}
                className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                  isRecording
                    ? "bg-rose-500 text-white animate-pulse shadow-md ring-4 ring-rose-200"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {isRecording ? "🔴" : "🎙️"}
              </HButton>

              {/* Send Button */}
              <HButton
                type="submit"
                disabled={!inputText.trim() || isProcessing}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white transition hover:bg-primary-700 disabled:opacity-40"
              >
                ➔
              </HButton>
            </Form>
          </Div>
        </Div>
      )}

      {/*
        Floating Trigger Bubble.

        The label is desktop-only. On a phone the pill was wide enough to sit on
        top of the answer chips behind it — a symptom checker asking someone to
        tap a sign they cannot see — so below `sm` this collapses to the circular
        microphone alone and keeps its accessible name in aria-label.
      */}
      <HButton
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close Assistant" : "Voice Assistant"}
        aria-expanded={isOpen}
        className="group flex items-center gap-2.5 rounded-full bg-gradient-to-r from-primary-600 to-teal-600 p-3 text-white shadow-xl ring-4 ring-white transition-all hover:scale-105 active:scale-95 sm:px-4 sm:py-3"
      >
        <Span className="relative flex h-6 w-6 items-center justify-center text-lg">
          🎙️
          <Span className="absolute -top-1 -right-1 flex h-3 w-3">
            <Span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-75" />
            <Span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
          </Span>
        </Span>
        <Span className="hidden text-sm font-semibold tracking-wide sm:inline">
          {isOpen ? "Close Assistant" : "Voice Assistant"}
        </Span>
      </HButton>
    </Div>
  );
}
