"use client";

import { useEffect, useRef, useState } from "react";
import { driver, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Answer = "revoke" | "remove";

const answers: { id: Answer; label: string }[] = [
  { id: "revoke", label: "Revoke or rotate it with the provider" },
  { id: "remove", label: "Delete the line from the code" },
];

const feedback: Record<Answer, string> = {
  revoke:
    "Correct. If the credential is real, anyone who has seen the commit can already use it. Revoking or rotating it with the provider is the only step that stops that access.",
  remove:
    "Not first. Deleting the line only changes later commits. The value stays in the commit history and anyone who copied it can still use it, so revoke or rotate it with the provider first.",
};

const followUp = "Then remove the hard-coded value and load the replacement at runtime.";

const runtimeExample = `const serviceToken = process.env.SERVICE_TOKEN;
if (!serviceToken) {
  throw new Error("SERVICE_TOKEN is not set");
}`;

function text(tag: string, content: string, className?: string) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

export function CredentialWalkthrough() {
  const tour = useRef<Driver | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
    return () => tour.current?.destroy();
  }, []);

  function start() {
    let answer: Answer | null = null;
    const instance = driver({
      showProgress: true,
      allowClose: true,
      overlayClickBehavior: () => {},
      popoverClass: "walkthrough-popover",
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Finish",
      steps: [
        {
          element: "#credential-excerpt",
          popover: {
            title: "What should you do first?",
            description: " ",
            showButtons: ["close"],
            onPopoverRender: (popover) => {
              popover.description.textContent = "";
              popover.description.append(
                text("p", "This masked excerpt matched a secret scanner rule. Assume the value is a real, exposed credential."),
              );
              const group = document.createElement("div");
              group.className = "walkthrough-answers";
              group.setAttribute("role", "group");
              group.setAttribute("aria-label", "Choose what to do first");
              const buttons = answers.map((option) => {
                const button = text("button", option.label, "walkthrough-answer") as HTMLButtonElement;
                button.type = "button";
                button.addEventListener("click", () => {
                  answer = option.id;
                  instance.moveNext();
                });
                return button;
              });
              group.append(...buttons);
              popover.description.append(group);
              setTimeout(() => buttons[0].focus(), 0);
            },
          },
        },
        {
          element: "#how-to-respond",
          popover: {
            title: "Why revocation or rotation comes first",
            description: " ",
            showButtons: ["next", "close"],
            onPopoverRender: (popover) => {
              popover.description.textContent = "";
              popover.description.append(text("p", answer ? feedback[answer] : feedback.revoke), text("p", followUp));
            },
          },
        },
        {
          element: "#how-to-respond",
          popover: {
            title: "Load the credential at runtime",
            description: " ",
            showButtons: ["next", "close"],
            doneBtnText: "Finish",
            onPopoverRender: (popover) => {
              popover.description.textContent = "";
              const code = document.createElement("pre");
              code.className = "walkthrough-code";
              code.append(text("code", runtimeExample));
              popover.description.append(
                text("p", "After the old value is revoked, read the new one from the environment instead of the source."),
                code,
              );
            },
          },
        },
      ],
      onNextClick: () => {
        if (instance.getActiveIndex() === 0 && !answer) return;
        instance.moveNext();
      },
      onDestroyed: () => {
        tour.current = null;
        trigger.current?.focus();
      },
    });
    tour.current = instance;
    setStarted(true);
    instance.drive();
  }

  return (
    <Button ref={trigger} type="button" onClick={start} disabled={!ready}>
      {started ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
      {started ? "Replay walkthrough" : "Start walkthrough"}
    </Button>
  );
}
