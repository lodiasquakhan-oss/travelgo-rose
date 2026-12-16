import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Copy, Shield } from 'lucide-react';
import { AWS_PHASES, AWS_SERVICES } from '../data/awsCurriculum.ts';

const PROGRESS_STORAGE_KEY = 'travelgo_rose_aws_phase_progress_v1';

export const AwsMentorView: React.FC = () => {
  const [selectedPhaseId, setSelectedPhaseId] = useState<number>(1);
  const [completedPhases, setCompletedPhases] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(PROGRESS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(completedPhases));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedPhases]);

  const activePhase =
    AWS_PHASES.find((p) => p.id === selectedPhaseId) || AWS_PHASES[0];

  const toggleComplete = (phaseId: number) => {
    setCompletedPhases((prev) =>
      prev.includes(phaseId) ? prev.filter((id) => id !== phaseId) : [...prev, phaseId]
    );
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-12">
      {/* Title */}
      <div className="border-b border-[#F5C6DB] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium text-[#9D174D]">
            AWS Solutions Architect Learning Guide · Python Flask + Boto3 Blueprint
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3D0824] text-balance">
            Step-by-Step AWS Cloud Travel Architecture
          </h1>
          <p className="text-sm text-[#7A3B5B] leading-relaxed">
            Follow Phases 1 through 8 at 2–3 hours per day to build, secure, and deploy
            the Python Flask edition of this travel platform onto Amazon EC2, DynamoDB,
            SNS, and IAM.
          </p>
        </div>
        <div className="bg-white border border-[#F5C6DB] rounded-xl px-5 py-3 shrink-0">
          <p className="text-xs text-[#7A3B5B]">Study Progress</p>
          <p className="font-display text-2xl font-semibold text-[#BE185D] tabular-nums">
            {completedPhases.length} / {AWS_PHASES.length} Phases
          </p>
        </div>
      </div>

      {/* Request Flow Diagram */}
      <section className="bg-white border border-[#F5C6DB] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
            How a Traveler Request Flows Through AWS
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            Every click follows a secure chain from the browser to managed AWS services.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
          {[
            {
              step: '01. Browser',
              title: 'Traveler UI',
              detail: 'HTML5, CSS3, JS submits search or booking form over HTTP/HTTPS.',
            },
            {
              step: '02. Amazon EC2',
              title: 'Nginx + Gunicorn',
              detail: 'Security Group allows port 80/443; Nginx proxies to Flask workers.',
            },
            {
              step: '03. AWS IAM',
              title: 'Instance Profile',
              detail: 'Grants temporary least-privilege credentials to Boto3 without keys.',
            },
            {
              step: '04. DynamoDB',
              title: 'Users & Bookings',
              detail: 'Stores hashed passwords and bookings via Partition + Sort Keys.',
            },
            {
              step: '05. Amazon SNS',
              title: 'Email Alerts',
              detail: 'Publishes sanitized confirmation & cancellation notices.',
            },
          ].map((node, idx) => (
            <div
              key={node.step}
              className="relative bg-[#FFF7FA] border border-[#F5C6DB] rounded-xl p-4 flex flex-col justify-between space-y-2"
            >
              <div>
                <p className="font-mono text-xs text-[#9D174D]">{node.step}</p>
                <h3 className="text-sm font-semibold text-[#3D0824] mt-1">{node.title}</h3>
                <p className="text-xs text-[#7A3B5B] mt-1 leading-relaxed">{node.detail}</p>
              </div>
              {idx < 4 && (
                <div className="hidden md:flex justify-end pt-1 text-[#DB2777]">
                  <ArrowRight className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Phase 1-8 Explorer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Phase Selector List */}
        <div className="lg:col-span-4 space-y-2">
          <h2 className="font-display text-xl font-semibold text-[#3D0824] mb-3">
            Phase 1–8 Curriculum
          </h2>
          {AWS_PHASES.map((phase) => {
            const isSelected = phase.id === activePhase.id;
            const isDone = completedPhases.includes(phase.id);
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => setSelectedPhaseId(phase.id)}
                className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-[#FCE7F1] border-[#DB2777]'
                    : 'bg-white border-[#F5C6DB] hover:border-[#DB2777]'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#3D0824]">{phase.title}</p>
                  <p className="text-xs text-[#7A3B5B]">{phase.deliverable}</p>
                </div>
                {isDone && (
                  <CheckCircle2 className="w-4 h-4 text-[#BE185D] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Phase Detail */}
        <div className="lg:col-span-8 bg-white border border-[#F5C6DB] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#FCE7F1] pb-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#9D174D]">
                Deliverable: {activePhase.deliverable}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
                {activePhase.title}
              </h2>
              <p className="text-sm text-[#7A3B5B] leading-relaxed">
                {activePhase.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleComplete(activePhase.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                completedPhases.includes(activePhase.id)
                  ? 'bg-[#FCE7F1] text-[#BE185D] border border-[#DB2777]'
                  : 'bg-[#DB2777] hover:bg-[#BE185D] text-white'
              }`}
            >
              {completedPhases.includes(activePhase.id)
                ? 'Phase Completed'
                : 'Mark Phase Done'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#3D0824]">
                Core Concepts to Learn
              </h3>
              <ul className="space-y-2 text-sm text-[#7A3B5B] list-disc pl-5">
                {activePhase.concepts.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[#3D0824]">
                Practical Tasks
              </h3>
              <ul className="space-y-2 text-sm text-[#7A3B5B] list-disc pl-5">
                {activePhase.tasks.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Commands */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#3D0824]">
                Terminal Commands
              </h3>
              <button
                type="button"
                onClick={() => handleCopy(`cmd-${activePhase.id}`, activePhase.commands)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#BE185D] hover:text-[#3D0824] cursor-pointer"
              >
                {copiedId === `cmd-${activePhase.id}` ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="bg-[#3D0824] text-[#FCE7F1] rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{activePhase.commands}</code>
            </pre>
          </div>

          {/* Code Blueprint */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#3D0824]">
                {activePhase.codeTitle}
              </h3>
              <button
                type="button"
                onClick={() => handleCopy(`code-${activePhase.id}`, activePhase.codeSnippet)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#BE185D] hover:text-[#3D0824] cursor-pointer"
              >
                {copiedId === `code-${activePhase.id}` ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="bg-[#FFF7FA] border border-[#F5C6DB] text-[#3D0824] rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{activePhase.codeSnippet}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Backend API & Python Flask Modules */}
      <section className="bg-white border border-[#F5C6DB] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
            Live Backend API &amp; AWS Flask Codebase
          </h2>
          <p className="text-sm text-[#7A3B5B]">
            This application runs on a modular Express + SQLite backend with scrypt password
            hashing, Bearer + partitioned cookie sessions, and transactional booking updates,
            paired with a ready-to-deploy Python Flask + Boto3 codebase in the workspace.
          </p>
        </div>

        <div className="overflow-x-auto border border-[#F5C6DB] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FFF7FA] border-b border-[#F5C6DB] text-[#7A3B5B]">
                <th className="py-3 px-4 font-semibold">Endpoint</th>
                <th className="py-3 px-4 font-semibold">Protection</th>
                <th className="py-3 px-4 font-semibold">Responsibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FCE7F1] text-[#3D0824]">
              <tr>
                <td className="py-3 px-4 font-mono text-[#BE185D]">POST /api/auth/register · login</td>
                <td className="py-3 px-4">Public · Scrypt Salted Hash</td>
                <td className="py-3 px-4 text-[#7A3B5B]">
                  Hashes passwords, stores traveler record, and issues signed session tokens.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-[#BE185D]">GET /api/search</td>
                <td className="py-3 px-4">Public · Query Validation</td>
                <td className="py-3 px-4 text-[#7A3B5B]">
                  Searches buses, trains, flights, and hotels with live SQLite seat/room counts.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-[#BE185D]">GET · POST /api/bookings</td>
                <td className="py-3 px-4">Authenticated · Ownership Scoped</td>
                <td className="py-3 px-4 text-[#7A3B5B]">
                  Lists user bookings, verifies booking ownership (403 on mismatch), and commits atomic bookings.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-[#BE185D]">POST /api/bookings/:id/cancel</td>
                <td className="py-3 px-4">Authenticated · Conditional Update</td>
                <td className="py-3 px-4 text-[#7A3B5B]">
                  Blocks duplicate cancellations (409), restores capacity, and dispatches SNS alert.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono text-[#BE185D]">GET · POST /api/notifications</td>
                <td className="py-3 px-4">Authenticated · Sanitized Payloads</td>
                <td className="py-3 px-4 text-[#7A3B5B]">
                  Manages SNS email subscription state and stores PII-free booking alerts.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Cost Control & Free Tier */}
      <section className="bg-[#FCE7F1]/70 border border-[#F5C6DB] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#BE185D] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#3D0824]">
              AWS Cost Control & Free Tier Checklist
            </h2>
            <p className="text-sm text-[#7A3B5B]">
              Free Tier eligibility varies by AWS account age and region. Always verify
              current AWS pricing and configure a $1 AWS Budgets alert before creating
              resources.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AWS_SERVICES.map((svc) => (
            <div
              key={svc.index}
              className="bg-white border border-[#F5C6DB] rounded-xl p-5 space-y-1.5"
            >
              <h3 className="text-sm font-semibold text-[#3D0824]">{svc.name}</h3>
              <p className="text-xs text-[#7A3B5B] leading-relaxed">{svc.freeTierNote}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
