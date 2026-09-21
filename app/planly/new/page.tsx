'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/app/context/AuthContext';

type PlanType = 'DSA' | 'System Design' | 'Development' | 'Certification' | 'Interview' | 'Exam' | 'Project' | 'ML/AI' | 'Computer Networks' | 'OS' | 'Custom';
type Intensity = 'sustainable' | 'balanced' | 'aggressive' | 'extreme';

interface Topic {
  id: string;
  name: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  subtopics: string[];
}

export default function CreatePlanPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login?redirect=/planly/new');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }
  
  const [formData, setFormData] = useState({
    name: '',
    types: ['DSA'] as PlanType[],
    objective: '',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    durationDays: 90,
    weekdayMinutes: 120,
    weekendMinutes: 240,
    intensity: 'balanced' as Intensity,
    deadline: null as string | null,
    deadlineDate: null as string | null,
    targetCompanies: [] as string[],
    topics: [] as Topic[],
    strategy: {
      adaptive: true,
      missedDayStrategy: 'redistribute' as 'move_forward' | 'redistribute' | 'use_buffer' | 'manual',
      revisionStrategy: 'weekly',
      weekendStrategy: 'same'
    }
  });

  const totalSteps = 5;

  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [importing, setImporting] = useState(false);
  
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

  function updateField(field: string, value: any) {
    setFormData(prev => ({ ...prev, [field]: value }));
  }

  // Calculate duration when end date changes
  useEffect(() => {
    if (formData.endDate && formData.startDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // Include both start and end dates
      if (diffDays > 0 && diffDays <= 365) {
        setFormData(prev => ({ ...prev, durationDays: diffDays }));
      }
    }
  }, [formData.endDate, formData.startDate]);

  async function handleSubmit() {
    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // Calculate end date if not provided
      let endDate = formData.endDate;
      if (!endDate && formData.startDate && formData.durationDays) {
        const start = new Date(formData.startDate);
        start.setDate(start.getDate() + formData.durationDays);
        endDate = start.toISOString().split('T')[0];
      }

      const res = await fetch('/api/planly/plans', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          ...formData,
          endDate,
          strategy: formData.strategy
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to create plan');
        return;
      }

      // Redirect to plan detail page
      router.push(`/planly/${data.plan._id}`);
    } catch (e: any) {
      setError(e.message || 'Failed to create plan');
    } finally {
      setLoading(false);
    }
  }

  function nextStep() {
    if (step < totalSteps) setStep(step + 1);
  }

  function prevStep() {
    if (step > 1) setStep(step - 1);
  }

  const canProceed = () => {
    if (step === 1) return formData.name.trim() && formData.objective.trim();
    if (step === 2) return formData.endDate || formData.durationDays > 0;
    if (step === 3) return true;
    if (step === 4) return true;
    if (step === 5) return true;
    return false;
  };

  function generatePrompt() {
    // Calculate end date if not provided
    let endDate = formData.endDate;
    if (!endDate && formData.startDate && formData.durationDays) {
      const start = new Date(formData.startDate);
      start.setDate(start.getDate() + formData.durationDays);
      endDate = start.toISOString().split('T')[0];
    }

    const topicsSection = formData.topics.length > 0 ? `
## Topics & Subtopics to Cover
${formData.topics.map((topic, idx) => `- **${topic.name}** (${topic.priority} priority)
${topic.subtopics.length > 0 ? topic.subtopics.map(st => `  - ${st}`).join('\n') : ''}`).join('\n\n')}
` : '';

    const companiesSection = formData.targetCompanies.length > 0 ? `
## Target Companies for Interview Preparation
${formData.targetCompanies.map((company, idx) => `- ${company}`).join('\n')}
Include company-specific question patterns, difficulty levels, and frequently asked topics.
` : '';

    const prompt = `You are an expert learning strategist and execution mentor with deep knowledge of technical interview preparation, skill acquisition, and performance tracking. Your task is to create a highly structured, actionable, and data-rich learning plan based on the user's goals, constraints, and preferences.

# USER OBJECTIVE

## Goal Information
- **Plan Name**: ${formData.name}
- **Primary Objective**: ${formData.objective}
- **Plan Types**: ${formData.types.join(', ')}
${formData.description ? `- **Description**: ${formData.description}` : ''}

## Timeline
- **Duration**: ${formData.durationDays} days
- **Start Date**: ${formData.startDate}
- **End Date**: ${endDate}
${formData.deadline ? `- **Hard Deadline**: ${formData.deadlineDate} (${formData.deadline})` : ''}

## Strategy & Preferences
- **Weekday Effort Capacity**: ${formData.weekdayMinutes} minutes/day
- **Weekend Effort Capacity**: ${formData.weekendMinutes} minutes/day
- **Intensity**: ${formData.intensity}
- **Adaptive Plan**: ${formData.strategy.adaptive ? 'Yes' : 'No'}
- **Missed Day Strategy**: ${formData.strategy.missedDayStrategy} (If redistributing pushes tasks beyond the capacity, you MUST extend the plan's endDate and exaggerate the timeline rather than overloading days)
- **Revision Strategy**: ${formData.strategy.revisionStrategy}
- **Weekend Strategy**: ${formData.strategy.weekendStrategy}
${companiesSection}
${topicsSection}
---

# OUTPUT REQUIREMENTS

You must return ONLY valid JSON. No markdown. No code fences. No explanations.

The JSON must follow this exact schema with comprehensive detail:

{
  "schemaVersion": "2.0",
  "plan": {
    "name": "string",
    "objective": "string",
    "type": "string",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD (Extended if missed days require it)",
    "timezone": "UTC",
    "targetCompanies": ["company1", "company2"],
    "strategy": {
      "intensity": "sustainable|balanced|aggressive|extreme",
      "adaptive": boolean,
      "missedDayStrategy": "move_forward|redistribute|use_buffer|reduce_workload|manual",
      "revisionStrategy": "none|weekly|biweekly|after_each_topic",
      "recoveryProtocol": {
        "enabled": boolean,
        "maxCatchupDays": number,
        "priorityAdjustment": "maintain|increase|decrease"
      }
    }
  },
  "milestones": [
    {
      "id": "m1",
      "title": "string",
      "description": "string (optional)",
      "targetDate": "YYYY-MM-DD",
      "metrics": {
        "tasksRequired": number,
        "estimatedHours": number,
        "successCriteria": ["criteria1", "criteria2"]
      },
      "tasksRequired": ["task_id_1", "task_id_2"] (optional)
    }
  ],
  "topics": [
    {
      "id": "t1",
      "name": "Topic Name",
      "category": "string",
      "priority": "low|medium|high|critical",
      "estimatedHours": number,
      "subtopics": [
        {
          "name": "Subtopic Name",
          "keywords": ["keyword1", "keyword2"],
          "difficulty": "beginner|intermediate|advanced",
          "estimatedMinutes": number
        }
      ],
      "resources": [
        {
          "type": "article|video|book|practice",
          "title": "Resource Title",
          "url": "optional URL"
        }
      ]
    }
  ],
  "days": [
    {
      "date": "YYYY-MM-DD",
      "dayNumber": number,
      "objectives": ["objective 1", "objective 2"],
      "topicsCovered": ["topic1", "topic2"],
      "tasks": [
        {
          "id": "d1-t1",
          "type": "theory|problem|revision|mock|buffer|custom|adhoc",
          "title": "Task Title",
          "description": "Provide a highly detailed, actionable description. Use basic HTML tags like <b>, <ul>, <li>, <br> to format neatly. DO NOT use markdown. DO NOT include random external links.",
          "keywords": ["keyword1", "keyword2", "keyword3"],
          "topicId": "topic_reference_id",
          "subtopicId": "subtopic_reference_id",
          "estimatedMinutes": number,
          "priority": "low|medium|high|critical",
          "difficulty": "beginner|intermediate|advanced",
          "questionId": "question_id (optional, for DSA problems)",
          "conceptId": "concept_id (optional)",
          "companyTags": ["company1", "company2"],
          "completionCriteria": [
            "Complete implementation",
            "Achieve 80% accuracy",
            "Solve within time limit"
          ],
          "dependencies": ["task_id_1"] (optional),
          "metadata": {
            "tags": ["array", "strings"],
            "notes": "Additional notes (NO URLs or promotional text)"
          }
        }
      ],
      "estimatedMinutes": number,
      
      "isRestDay": boolean,
      "isBufferDay": boolean,
      "isRevisionDay": boolean,
      "metrics": {
        "totalTasks": number,
        "criticalTasks": number,
        "estimatedWorkload": "light|moderate|heavy|intense"
      }
    }
  ],
  "analytics": {
    "trackingMetrics": [
      "daily_completion_rate",
      "time_spent_per_topic",
      "accuracy_rate",
      "streak_count",
      "weak_areas",
      "improvement_trajectory"
    ],
    "adaptationRules": [
      {
        "trigger": "missed_days_count > 2",
        "action": "redistribute_remaining_tasks",
        "priority": "high"
      },
      {
        "trigger": "completion_rate < 0.6",
        "action": "reduce_daily_load_by_20_percent",
        "priority": "medium"
      }
    ],
    "progressCheckpoints": [
      {
        "dayNumber": number,
        "expectedCompletion": number,
        "milestoneId": "reference"
      }
    ]
  }
}

# PLANNING GUIDELINES

1. **Strict Daily Capacity**: The total \`estimatedMinutes\` for ALL tasks on a weekday MUST NEVER exceed ${formData.weekdayMinutes} minutes, and on a weekend day MUST NEVER exceed ${formData.weekendMinutes} minutes. If you run out of capacity, push tasks to the next day. If this extends the overall duration, exaggerate the timeline and extend the endDate rather than overloading the days.

2. **Sprint-Based Architecture**: Structure the learning into weekly sprints. Group concepts logically so each week builds a specific competency.

3. **Premium Content & HTML formatting**: Make the plan feel like it was created by a premium mentor. Use HTML tags (<b>, <ul>, <li>, <br>) in the task descriptions to format the instructions beautifully. DO NOT use markdown. Do NOT use random urls or tags. Keep it clean and elegant.

4. **Intensity Mapping**:
   - Sustainable: 60-70% of max capacity, more buffer days, weekly revision
   - Balanced: 75-85% of max capacity, moderate buffer, biweekly revision
   - Aggressive: 85-95% of max capacity, minimal buffer, after_each_topic revision
   - Extreme: 95-100% of max capacity, no buffer, daily revision

3. **Milestones**: Create meaningful milestones every 10-15 days or at topic completions. Include measurable success criteria.

4. **Buffer Days**: Add buffer days based on intensity (more for sustainable, fewer for aggressive).

5. **Revision**: Schedule revision sessions according to the revision strategy. Use spaced repetition principles.

6. **Weekend Strategy**:
   - same: Same workload as weekdays
   - reduced: 50-60% of weekday workload
   - heavy_practice: 150% of weekday workload, focus on problems
   - revision: Dedicated revision and catch-up
   - flexible: Lighter schedule with optional tasks

7. **Task Estimation**: DO NOT combine multiple activities into a single task. You MUST generate multiple separate tasks per day for each specific activity (e.g., one task for Theory, one task for Problem 1, one task for Problem 2). 
   - Theory: 15-30 minutes
   - Easy problems: 20-30 minutes
   - Medium problems: 30-45 minutes
   - Hard problems: 45-60 minutes
   - Revision: 15-30 minutes per topic
   - Mock tests: 90-180 minutes

8. **Company-Specific Preparation**: If target companies are specified, include:
   - Company-specific question patterns
   - Difficulty levels commonly asked
   - Frequently tested topics
   - Tag relevant tasks with company names

9. **Progress Tracking**: Each day should include metrics for tracking completion and understanding.

10. **Adaptive Recovery**: Build in protocols for handling missed days:
    - Automatic redistribution of tasks
    - Priority adjustment based on deadline proximity
    - Buffer utilization strategies

11. **Topic Coverage**: Ensure all specified topics and subtopics are covered with appropriate depth.

12. **Keywords & Metadata**: Include relevant keywords for each task to enable smart search and filtering.

Return ONLY the JSON response. Ensure it is valid JSON that can be parsed directly.`;

    setGeneratedPrompt(prompt);
    setShowPromptModal(true);
  }

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="max-w-3xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-2">
          <Link href="/planly" className="text-gray-500 hover:text-black text-sm">← Back to Plans</Link>
        </div>
        
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Create New Plan</h1>
          <p className="text-gray-600 mt-1">Define your goal and we&apos;ll help you execute it</p>
        </div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex justify-between text-xs text-gray-500 mb-2">
            <span>Step {step} of {totalSteps}</span>
            <span>{Math.round((step / totalSteps) * 100)}% complete</span>
          </div>
          <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-black transition-all duration-300"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Form Steps */}
        <div className="border border-gray-300 p-6 mb-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-1">Goal & Objective</h2>
                <p className="text-gray-600 text-sm mb-6">What are you trying to accomplish?</p>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Plan Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                  placeholder="e.g., DSA Interview Preparation"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Plan Type(s)</label>
                <div className="flex flex-wrap gap-2">
                  {['DSA', 'System Design', 'Development', 'Certification', 'Interview', 'Exam', 'Project', 'ML/AI', 'Computer Networks', 'OS', 'Custom'].map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        const newTypes = formData.types.includes(type as PlanType)
                          ? formData.types.filter(t => t !== type)
                          : [...formData.types, type as PlanType];
                        updateField('types', newTypes);
                      }}
                      className={`px-4 py-2 text-sm border transition-colors ${
                        formData.types.includes(type as PlanType)
                          ? 'border-black bg-black text-white'
                          : 'border-gray-300 bg-white text-gray-700 hover:border-gray-500'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {formData.types.includes('Interview') && (
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Target Companies</label>
                  <input
                    type="text"
                    onChange={(e) => updateField('targetCompanies', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                    className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                    placeholder="e.g., Google, Microsoft, Amazon, Meta"
                  />
                  <p className="text-xs text-gray-500 mt-1">Separate multiple companies with commas</p>
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-600 mb-2">Topics to Cover (optional)</label>
                <div className="space-y-2">
                  {formData.topics.map((topic, idx) => (
                    <div key={topic.id || idx} className="flex gap-2 items-start">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={topic.name}
                          onChange={(e) => {
                            const newTopics = [...formData.topics];
                            newTopics[idx] = { ...newTopics[idx], name: e.target.value };
                            updateField('topics', newTopics);
                          }}
                          className="w-full bg-gray-100 border border-gray-300 px-3 py-2 text-sm text-black focus:outline-none focus:border-gray-500"
                          placeholder="Topic name (e.g., Dynamic Programming)"
                        />
                        <input
                          type="text"
                          value={topic.subtopics.join(', ')}
                          onChange={(e) => {
                            const newTopics = [...formData.topics];
                            newTopics[idx] = { ...newTopics[idx], subtopics: e.target.value.split(',').map(s => s.trim()).filter(Boolean) };
                            updateField('topics', newTopics);
                          }}
                          className="w-full bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-black focus:outline-none focus:border-gray-500 mt-1"
                          placeholder="Subtopics (comma-separated)"
                        />
                      </div>
                      <select
                        value={topic.priority}
                        onChange={(e) => {
                          const newTopics = [...formData.topics];
                          newTopics[idx] = { ...newTopics[idx], priority: e.target.value as any };
                          updateField('topics', newTopics);
                        }}
                        className="bg-gray-100 border border-gray-300 px-2 py-2 text-xs text-black focus:outline-none"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                      <button
                        onClick={() => {
                          const newTopics = formData.topics.filter((_, i) => i !== idx);
                          updateField('topics', newTopics);
                        }}
                        className="text-gray-400 hover:text-red-500 p-1"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => updateField('topics', [...formData.topics, { id: Date.now().toString(), name: '', priority: 'medium', subtopics: [] }])}
                    className="text-sm text-gray-600 hover:text-black flex items-center gap-1"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Topic
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Primary Objective *</label>
                <textarea
                  value={formData.objective}
                  onChange={(e) => updateField('objective', e.target.value)}
                  className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500 h-24 resize-none"
                  placeholder="e.g., Complete 150 DSA problems and be ready for FAANG interviews"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Description (optional)</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500 h-20 resize-none"
                  placeholder="Additional context about your goal..."
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-1">Timeline</h2>
                <p className="text-gray-600 text-sm mb-6">How long do you have to achieve this goal?</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Start Date</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => updateField('startDate', e.target.value)}
                    className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">End Date</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => updateField('endDate', e.target.value)}
                    className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">Duration (days)</label>
                <input
                  type="number"
                  value={formData.durationDays}
                  onChange={(e) => updateField('durationDays', parseInt(e.target.value) || 0)}
                  className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                  min="1"
                  max="365"
                />
              </div>

              <div className="pt-4 border-t border-gray-200">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.deadline !== null}
                    onChange={(e) => updateField('deadline', e.target.checked ? 'interview' : null)}
                    className="w-4 h-4 accent-black"
                  />
                  <span className="text-sm">I have a hard deadline (interview, exam, etc.)</span>
                </label>
                
                {formData.deadline && (
                  <div className="mt-4">
                    <label className="block text-sm text-gray-600 mb-2">Deadline Date</label>
                    <input
                      type="date"
                      value={formData.deadlineDate || ''}
                      onChange={(e) => updateField('deadlineDate', e.target.value)}
                      className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-1">Effort & Intensity</h2>
                <p className="text-gray-600 text-sm mb-6">How much time can you commit daily?</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Weekday Effort (Mins/day) *</label>
                  <input
                    type="number"
                    min="15"
                    max="1440"
                    value={formData.weekdayMinutes}
                    onChange={(e) => updateField('weekdayMinutes', parseInt(e.target.value) || 120)}
                    className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                    placeholder="e.g., 120 for 2 hours"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Weekend Effort (Mins/day) *</label>
                  <input
                    type="number"
                    min="15"
                    max="1440"
                    value={formData.weekendMinutes}
                    onChange={(e) => updateField('weekendMinutes', parseInt(e.target.value) || 240)}
                    className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                    placeholder="e.g., 240 for 4 hours"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-sm text-gray-600 mt-6 mb-2">Pacing Strategy</label>
                {[
                  { value: 'sustainable', label: 'Sustainable', desc: 'Lower daily load, more buffer and revision' },
                  { value: 'balanced', label: 'Balanced', desc: 'Moderate pace with regular reviews' },
                  { value: 'aggressive', label: 'Aggressive', desc: 'Higher daily load, less buffer' },
                  { value: 'extreme', label: 'Extreme', desc: 'Maximum intensity, minimal rest' }
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${
                      formData.intensity === opt.value 
                        ? 'border-black bg-gray-200' 
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="intensity"
                      value={opt.value}
                      checked={formData.intensity === opt.value}
                      onChange={(e) => updateField('intensity', e.target.value)}
                      className="mt-1 w-4 h-4 accent-black"
                    />
                    <div>
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-gray-600 text-sm">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="pt-4 border-t border-gray-200">
                <label className="flex items-center gap-3 cursor-pointer mb-3">
                  <input
                    type="checkbox"
                    checked={formData.strategy.adaptive}
                    onChange={(e) => updateField('strategy', { ...formData.strategy, adaptive: e.target.checked })}
                    className="w-4 h-4 accent-black"
                  />
                  <span className="text-sm">Allow Planly to adapt the schedule based on performance</span>
                </label>
                
                <div className="mt-4 p-4 bg-gray-100 border border-gray-300 rounded text-sm text-gray-700">
                  <p className="font-medium mb-2">How adaptation works:</p>
                  <ul className="list-disc list-inside space-y-1 text-xs">
                    <li>Planly monitors your daily progress and completion rate</li>
                    <li>If you fall behind, upcoming tasks are automatically adjusted</li>
                    <li>Weekend workload may increase to compensate for missed weekdays</li>
                    <li>Revision sessions may be reduced if deadline pressure increases</li>
                    <li>You&apos;ll always see proposed changes before they&apos;re applied</li>
                  </ul>
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">If you miss a day...</label>
                <select
                  value={formData.strategy.missedDayStrategy}
                  onChange={(e) => updateField('strategy', { ...formData.strategy, missedDayStrategy: e.target.value })}
                  className="w-full bg-gray-100 border border-gray-300 px-4 py-3 text-black focus:outline-none focus:border-gray-500"
                >
                  <option value="move_forward">Move tasks forward</option>
                  <option value="redistribute">Redistribute across the week</option>
                  <option value="use_buffer">Use buffer days</option>
                  <option value="manual">Let me recover manually</option>
                </select>
                <p className="text-xs text-gray-500 mt-2">
                  {formData.strategy.missedDayStrategy === 'redistribute' && 
                    "Tasks from missed days will be spread across remaining days in the week, maintaining balance without overwhelming any single day."}
                  {formData.strategy.missedDayStrategy === 'move_forward' && 
                    "All subsequent tasks will be shifted forward by the number of missed days."}
                  {formData.strategy.missedDayStrategy === 'use_buffer' && 
                    "Buffer days built into your plan will be used to absorb missed content."}
                  {formData.strategy.missedDayStrategy === 'manual' && 
                    "You'll manually decide how to handle missed tasks when they occur."}
                </p>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-1">Review Your Plan</h2>
                <p className="text-gray-600 text-sm mb-6">Confirm your plan details before generating the AI prompt</p>
              </div>

              <div className="space-y-4 text-sm">
                <div className="space-y-4">
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Plan Name</span>
                    <span className="font-medium">{formData.name}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Type(s)</span>
                    <span>{formData.types.join(', ')}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Duration</span>
                    <span>{formData.durationDays} days</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Intensity</span>
                    <span className="capitalize">{formData.intensity}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Weekday Effort</span>
                    <span>{formData.weekdayMinutes} mins/day</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">Weekend Effort</span>
                    <span>{formData.weekendMinutes} mins/day</span>
                  </div></div>
                <div className="flex justify-between py-2 border-b border-gray-200">
                  <span className="text-gray-600">Adaptive</span>
                  <span>{formData.strategy.adaptive ? 'Yes' : 'No'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-200">
                  <span className="text-gray-600">Start Date</span>
                  <span>{new Date(formData.startDate).toLocaleDateString()}</span>
                </div>
                {formData.endDate && (
                  <div className="flex justify-between py-2 border-b border-gray-200">
                    <span className="text-gray-600">End Date</span>
                    <span>{new Date(formData.endDate).toLocaleDateString()}</span>
                  </div>
                )}
              </div>

              <div className="pt-4">
                <p className="text-gray-600 text-sm mb-2">Objective:</p>
                <p className="text-sm">{formData.objective}</p>
              </div>

              {formData.description && (
                <div className="pt-2">
                  <p className="text-gray-600 text-sm mb-2">Description:</p>
                  <p className="text-sm">{formData.description}</p>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold mb-1">Generate AI Prompt</h2>
                <p className="text-gray-600 text-sm mb-6">Copy this prompt and paste it into your preferred AI (ChatGPT, Claude, Gemini) to generate your personalized plan</p>
              </div>

              <div className="border border-gray-300 rounded p-4 bg-gray-50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-gray-600">AI PROMPT</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(generatedPrompt);
                    }}
                    className="text-xs px-3 py-1.5 border border-gray-700 hover:bg-gray-200 transition-colors"
                  >
                    Copy Prompt
                  </button>
                </div>
                <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap max-h-96 overflow-y-auto border border-gray-200 rounded p-3 bg-white">
                  {generatedPrompt}
                </pre>
              </div>

              <div className="border border-gray-200 rounded p-4 bg-white">
                <h3 className="font-medium mb-3 text-sm">Instructions:</h3>
                <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
                  <li>Click <strong>Copy & Open ChatGPT</strong> button below</li>
                  <li>The prompt will be copied and ChatGPT will open automatically</li>
                  <li>Paste the prompt and ask the AI to return ONLY the JSON response</li>
                  <li>Copy the JSON response from the AI</li>
                  <li>Paste it in the JSON input field below</li>
                  <li>Click <strong>Validate & Import</strong> to import your plan</li>
                </ol>
              </div>

              <div className="border border-gray-300 rounded p-4 bg-gray-50">
                <h3 className="font-medium mb-3 text-sm">Paste AI JSON Response Here</h3>
                <textarea
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  className="w-full h-48 bg-white border border-gray-300 p-3 font-mono text-xs text-black focus:outline-none focus:border-gray-500"
                  placeholder='{"schemaVersion": "2.0", "plan": {...}, "days": [...], "milestones": [...]}'
                />
                {validationResult?.valid && (
                  <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
                    <div className="font-medium mb-2">✓ JSON Validated Successfully</div>
                    <div className="grid grid-cols-3 gap-4 text-xs">
                      <div><span className="text-gray-600">Duration:</span> {validationResult.summary?.totalDays} days</div>
                      <div><span className="text-gray-600">Tasks:</span> {validationResult.summary?.totalTasks}</div>
                      <div><span className="text-gray-600">Milestones:</span> {validationResult.summary?.totalMilestones}</div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-gray-100 border border-gray-300 rounded text-sm text-gray-700">
                <p className="font-medium mb-2">Ready to Import:</p>
                <p className="text-xs">
                  Paste your AI-generated JSON above, validate it, and import directly into Planly. No need to navigate away!
                </p>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="border border-red-300 bg-red-100 p-4 text-red-700 text-sm mb-6">
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between">
          <button
            onClick={prevStep}
            disabled={step === 1}
            className="px-6 py-2.5 border border-gray-700 hover:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Back
          </button>
          
          {step < totalSteps ? (
            step === 4 ? (
              <button
                onClick={generatePrompt}
                disabled={!canProceed()}
                className="px-6 py-2.5 bg-black text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Generate AI Prompt
              </button>
            ) : (
              <button
                onClick={nextStep}
                disabled={!canProceed()}
                className="px-6 py-2.5 bg-black text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            )
          ) : (
            <div className="flex gap-3">
              <button
                onClick={handleValidate}
                disabled={validating || !jsonInput.trim()}
                className="px-6 py-2.5 border border-gray-700 hover:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {validating ? 'Validating...' : 'Validate JSON'}
              </button>
              <button
                onClick={handleImport}
                disabled={importing || !validationResult?.valid}
                className="px-6 py-2.5 bg-black text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {importing ? 'Importing...' : 'Validate & Import'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Prompt Modal */}
      {showPromptModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="border-b border-gray-200 p-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Your FAANG-Level Mentor Prompt</h2>
                <p className="text-sm text-gray-600">Copy this and paste into your AI of choice</p>
              </div>
              <button
                onClick={() => {
                  setShowPromptModal(false);
                  setStep(5);
                }}
                className="text-gray-500 hover:text-black"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4">
              <div className="mb-4">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generatedPrompt);
                    setShowPromptModal(false);
                    setStep(5);
                  }}
                  className="text-sm px-4 py-2 border border-gray-700 hover:bg-gray-100 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy & Continue
                </button>
              </div>
              
              <pre className="text-xs font-mono text-gray-800 whitespace-pre-wrap bg-gray-50 border border-gray-200 rounded p-4 max-h-[60vh] overflow-y-auto">
                {generatedPrompt}
              </pre>
              
              <div className="mt-6 border-t border-gray-200 pt-4">
                <h3 className="font-medium mb-3">Next Steps:</h3>
                <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
                  <li>Click "Copy & Open ChatGPT" button below</li>
                  <li>Paste the prompt into ChatGPT/Claude/Gemini</li>
                  <li>Request ONLY JSON output (no markdown formatting)</li>
                  <li>Copy the AI's JSON response</li>
                  <li>Paste it in the JSON field on this page</li>
                  <li>Click "Validate & Import" to import your plan</li>
                </ol>
              </div>
            </div>
            
            <div className="border-t border-gray-200 p-4 flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowPromptModal(false);
                  setStep(5);
                }}
                className="px-4 py-2 border border-gray-700 hover:bg-gray-100 transition-colors"
              >
                Continue to Import
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(generatedPrompt);
                  window.open('https://chat.openai.com', '_blank');
                  setShowPromptModal(false);
                  setStep(5);
                }}
                className="px-4 py-2 bg-black text-white hover:bg-gray-800 transition-colors"
              >
                Copy & Open ChatGPT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
