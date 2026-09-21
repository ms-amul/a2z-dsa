'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ImportPlanPage() {
  const router = useRouter();
  const [jsonInput, setJsonInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  async function handleValidate() {
    setValidating(true);
    setError('');
    setValidationResult(null);

    try {
      const token = localStorage.getItem('token');
      
      let parsed;
      try {
        parsed = JSON.parse(jsonInput);
      } catch (e: any) {
        setError('Invalid JSON: ' + e.message);
        return;
      }

      const res = await fetch('/api/planly/import', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(parsed)
      });

      if (res.status === 401) {
        window.location.href = '/';
        return;
      }

      const data = await res.json();
      
      if (!res.ok) {
        setError(data.errors?.[0]?.message || 'Validation failed');
        return;
      }

      setValidationResult(data);
    } catch (e: any) {
      setError(e.message || 'Validation failed');
    } finally {
      setValidating(false);
    }
  }

  async function handleImport() {
    if (!validationResult?.valid) return;

    setImporting(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      const res = await fetch('/api/planly/import/confirm', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ data: JSON.parse(jsonInput) })
      });

      if (res.status === 401) {
        window.location.href = '/';
        return;
      }

      const data = await res.json();
      
      if (!res.ok) {
        setError(data.error || 'Import failed');
        return;
      }

      router.push('/planly/' + data.plan._id);
    } catch (e: any) {
      setError(e.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-2">
          <Link href="/planly" className="text-gray-500 hover:text-white text-sm">← Back to Plans</Link>
        </div>
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Import AI Plan</h1>
          <p className="text-gray-400 mt-1">Paste your AI-generated plan JSON below</p>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Plan JSON</label>
            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="w-full h-96 bg-gray-900 border border-gray-800 p-4 font-mono text-sm text-white focus:outline-none focus:border-gray-600"
              placeholder='{"schemaVersion": "1.0", "plan": {...}, "days": [...], "milestones": [...]}'
            />
          </div>

          {error && (
            <div className="border border-red-900 bg-red-900/20 p-4 text-red-400 text-sm">
              {error}
            </div>
          )}

          {validationResult?.valid && (
            <div className="border border-gray-800 p-4">
              <h3 className="font-medium mb-3">Import Preview</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="text-gray-500">Duration</div>
                  <div className="text-lg">{validationResult.summary?.totalDays} days</div>
                </div>
                <div>
                  <div className="text-gray-500">Tasks</div>
                  <div className="text-lg">{validationResult.summary?.totalTasks}</div>
                </div>
                <div>
                  <div className="text-gray-500">Milestones</div>
                  <div className="text-lg">{validationResult.summary?.totalMilestones}</div>
                </div>
                <div>
                  <div className="text-gray-500">Est. Hours</div>
                  <div className="text-lg">{validationResult.summary?.estimatedHours}h</div>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-4 pt-4">
            <button
              onClick={handleValidate}
              disabled={validating || !jsonInput.trim()}
              className="px-6 py-2.5 border border-gray-700 hover:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {validating ? 'Validating...' : 'Validate JSON'}
            </button>
            
            {validationResult?.valid && (
              <button
                onClick={handleImport}
                disabled={importing}
                className="px-6 py-2.5 bg-white text-black hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {importing ? 'Importing...' : 'Import Plan'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
