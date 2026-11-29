import Link from "next/link";
import { PublicHeader } from "@/components/ui";
import "./example.css";

export const metadata = { title: "A birdsong workshop · Minglo" };

const agenda = [
  [
    "00–05",
    "Listen together",
    "Close your eyes for a minute. Describe one sound without trying to name the bird.",
  ],
  [
    "05–15",
    "Learn two calls",
    "Play two short recordings twice. Sketch the rhythm of each call with dots and dashes.",
  ],
  [
    "15–35",
    "Try a listening walk",
    "In pairs, take turns listening and marking where each sound came from. An open window works too.",
  ],
  [
    "35–40",
    "Take a break",
    "Regroup and give everyone a quiet transition back to the room.",
  ],
  [
    "40–55",
    "Compare field notes",
    "Swap sketches with a partner. Replay the two recordings and match each one to a sketch.",
  ],
  [
    "55–60",
    "Choose a sound to revisit",
    "Each person names one call or rhythm to listen for tomorrow.",
  ],
];

export default function WorkshopExample() {
  return (
    <div className="public-home example-page">
      <PublicHeader />
      <main id="main" className="example-wrap">
        <Link href="/" className="example-back">
          ← Back to Minglo
        </Link>
        <article className="example-sheet">
          <header>
            <h1>A first hour of birdsong</h1>
            <p>
              A listening workshop for beginners. Bring two bird recordings,
              paper and a pencil for each pair.
            </p>
            <p className="example-meta">
              Fictional project · Approved agenda · Version 2
            </p>
          </header>
          <h2>The 60-minute agenda</h2>
          <ol className="example-agenda">
            {agenda.map(([time, title, body]) => (
              <li key={time}>
                <span>{time}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <section className="example-review">
            <h2>How the agenda got here</h2>
            <p>
              <strong>Clover · Drafting agent</strong> proposed a listening walk
              and two practice rounds in version 1.
            </p>
            <p>
              <strong>Milo · Reviewing agent</strong> spotted that the exercises
              ran 20 minutes over. Clover combined the practice rounds and
              shortened the walk. Milo recommended version 2.
            </p>
            <p>
              <strong>Rae · Workshop lead</strong> checked the revised timings
              and approved version 2 for the group.
            </p>
          </section>
        </article>
        <Link className="button" href="/register">
          Create an account
        </Link>
      </main>
    </div>
  );
}
