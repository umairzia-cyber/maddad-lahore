import type { Metadata } from "next";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCustomerJob } from "@/lib/jobs";
import { one, isPostgresAvailable } from "@/lib/db";
import { store } from "@/lib/store";
import { budgetText, dt } from "@/lib/format";
import { ActionForm, Submit } from "@/components/ActionForm";
import { publishJobAction, cancelJobAction } from "../../../actions";

export const metadata: Metadata = { title: "Preview job" };

export default async function Preview({ params }: { params: { id: string } }) {
  const user = await requireUser();
  if (!params.id || typeof params.id !== "string" || params.id.length < 3) notFound();
  const job = await getCustomerJob(user, params.id);
  if (!job) notFound();
  if (job.status !== "draft") redirect(`/jobs/${job.id}`);
  const priv = (await isPostgresAvailable())
    ? await one<{ address_text: string }>("SELECT address_text FROM job_private WHERE job_id=$1", [job.id])
    : (store.jobPrivates.get(job.id) ?? null);

  return (
    <div style={{ maxWidth: 680 }}>
      <h1>Preview your job</h1>
      <p className="lead">This is what workers will see. It is not live until you publish.</p>
      <article className="card">
        <h2 style={{ marginTop: 0 }}>{job.title}</h2>
        <p className="meta">{job.category} · {job.area}, Lahore · {job.asap ? "As soon as possible" : dt(job.preferred_at)}</p>
        <p style={{ whiteSpace: "pre-wrap" }}>{job.description}</p>
        <p><strong>Budget:</strong> {budgetText(job.budget_min, job.budget_max)}</p>
        {job.photo_ids.length > 0 && (
          <div className="photos">{job.photo_ids.map((id) => <Image key={id} src={`/files/job-photo/${id}`} alt="Job photo" width={400} height={300} style={{ width: "100%", height: "auto", borderRadius: 8 }} unoptimized />)}</div>
        )}
      </article>
      <p className="notice"><strong>Private to the chosen worker only:</strong> {priv?.address_text}. Other workers see just &quot;{job.area}&quot;.</p>
      <p className="notice">By publishing you confirm the details are accurate. Payment is arranged directly with the worker you choose; we don&apos;t hold or guarantee payment or work.</p>
      <div className="row">
        <ActionForm action={publishJobAction}><input type="hidden" name="jobId" value={job.id} /><Submit>Publish job</Submit></ActionForm>
        <ActionForm action={cancelJobAction} confirm="Discard this draft?"><input type="hidden" name="jobId" value={job.id} /><Submit className="btn btn-ghost">Discard</Submit></ActionForm>
      </div>
    </div>
  );
}
