import type { Metadata } from "next";
import { TopicQueueClient } from "@/components/queue/TopicQueueClient";
import { listTopics } from "@/lib/db/topics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Antrean Topik",
  description:
    "Daftar topik blog berikutnya beserta alasan pemilihan dan penyaring keamanan kesehatan mental di Satu Blog.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function QueuePage() {
  const topics = await listTopics();

  return (
    <div className="mx-auto max-w-9xl px-4 py-8 sm:px-20 sm:py-10">
      <TopicQueueClient topics={topics} />
    </div>
  );
}
