import { useState } from 'react';
import { BookOpen, Loader2, X } from 'lucide-react';
import { useTeacher } from '../context/TeacherContext';

export default function AddSubjectModal({ open, onClose }) {
  const { createSubject } = useTeacher();

  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const code = subjectCode.trim().toUpperCase();
    const name = subjectName.trim();
    if (!code || !name) {
      setFormError('Both Subject Code and Subject Name are required.');
      return;
    }

    setSaving(true);
    const created = await createSubject(
      { subjectCode: code, subjectName: name },
      (errMsg) => setFormError(errMsg)
    );
    setSaving(false);

    if (created) {
      setSubjectCode('');
      setSubjectName('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#D4CBBF] bg-[#F7F4EE] p-6 shadow-2xl dark:border-[#28344B] dark:bg-[#161E2E]">
        <div className="flex items-center justify-between border-b border-[#D4CBBF] pb-3 dark:border-[#28344B]">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#0F766E] dark:text-[#14B8A6]" />
            <h3 className="font-['Outfit'] text-[18px] font-bold text-[#1C1917] dark:text-[#F3F6FC]">
              Add Subject
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#E2DBD0] dark:text-[#94A3B8] dark:hover:bg-[#1F293D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/10 px-3 py-2 text-xs font-semibold text-[#E11D48] dark:text-[#F43F5E]">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Subject Code
            </label>
            <input
              required
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value.toUpperCase())}
              placeholder="e.g., CS501"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['JetBrains_Mono'] text-[14px] uppercase text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
            />
          </div>

          <div>
            <label className="mb-1 block font-['DM_Sans'] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#57534E] dark:text-[#94A3B8]">
              Subject Name
            </label>
            <input
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g., Machine Learning"
              className="w-full rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-3 py-2 font-['DM_Sans'] text-[14px] text-[#1C1917] focus:border-[#0F766E] focus:outline-none dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC] dark:focus:border-[#14B8A6]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4CBBF] bg-[#E2DBD0] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#D4CBBF] dark:border-[#28344B] dark:bg-[#1F293D] dark:text-[#F3F6FC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50 dark:bg-[#14B8A6] dark:hover:bg-[#2DD4BF]"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Subject
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
