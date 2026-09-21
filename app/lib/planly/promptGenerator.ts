/**
 * Generate AI prompt for plan creation
 */

import type { 
  PlanType, 
  Intensity, 
  MissedDayStrategy, 
  RevisionStrategy, 
  WeekendStrategy 
} from '@/app/types/planly';

interface PlanPromptData {
  goal: {
    planName: string;
    objective: string;
    why: string;
    targetOutcome: string;
    planType: PlanType | string;
  };
  timeline: {
    durationDays: number;
    startDate: string;
    endDate: string;
    hasHardDeadline: boolean;
    deadlineDate?: string;
    deadlineEvent?: string;
  };
  availability: {
    weeklySchedule: {
      [day: string]: {
        available: boolean;
        targetMinutes: number;
        minMinutes?: number;
        maxMinutes?: number;
      };
    };
  };
  preferences: {
    intensity: Intensity;
    theoryVsPractice: 'theory' | 'practice' | 'balanced';
    problemSolvingPreference: 'guided' | 'independent' | 'mixed';
    revisionFrequency: 'none' | 'weekly' | 'biweekly' | 'after_each_topic';
    difficultyProgression: 'easy_first' | 'progressive' | 'hard_first';
    preferredSessionLength: number;
    preferredStudyTime: 'morning' | 'afternoon' | 'evening' | 'night';
    maxDailyQuestions: number;
    includeRevisionDays: boolean;
    includeBufferDays: boolean;
    includeMockTests: boolean;
    includeInterviewSimulations: boolean;
    includeSpacedRepetition: boolean;
  };
  constraints: {
    missedDayStrategy: MissedDayStrategy;
    adaptive: boolean;
    weekendStrategy: WeekendStrategy;
    obligations: Array<{
      title: string;
      recurrence: string;
      daysOfWeek: number[];
      startTime: string;
      endTime: string;
    }>;
  };
  dsaSelection?: {
    topics: Array<{
      name: string;
      difficulties: ('Easy' | 'Medium' | 'Hard')[];
      knowledgeLevel: 'never_studied' | 'beginner' | 'familiar' | 'comfortable' | 'strong';
    }>;
    questionIds: string[];
    totalQuestions: number;
    difficultyDistribution: {
      easy: number;
      medium: number;
      hard: number;
    };
  };
}

export function generatePlanPrompt(data: PlanPromptData): string {
  const { goal, timeline, availability, preferences, constraints, dsaSelection } = data;

  return `You are an expert learning strategist and execution mentor. Your task is to create a highly structured, actionable learning plan based on the user's goals, constraints, and preferences.

# USER OBJECTIVE

## Goal Information
- **Plan Name**: ${goal.planName}
- **Primary Objective**: ${goal.objective}
- **Why**: ${goal.why}
- **Target Outcome**: ${goal.targetOutcome}
- **Plan Type**: ${goal.planType}

## Timeline
- **Duration**: ${timeline.durationDays} days
- **Start Date**: ${timeline.startDate}
- **End Date**: ${timeline.endDate}
${timeline.hasHardDeadline ? `- **Hard Deadline**: ${timeline.deadlineDate} (${timeline.deadlineEvent})` : ''}

## Availability (Weekly Schedule)
${Object.entries(availability.weeklySchedule).map(([day, schedule]) => 
  `${day.charAt(0).toUpperCase() + day.slice(1)}: ${schedule.available ? `${schedule.targetMinutes} minutes target` : 'Not available'}`
).join('\n')}

## Learning Preferences
- **Intensity**: ${preferences.intensity}
- **Theory vs Practice**: ${preferences.theoryVsPractice}
- **Problem Solving**: ${preferences.problemSolvingPreference}
- **Revision Frequency**: ${preferences.revisionFrequency}
- **Difficulty Progression**: ${preferences.difficultyProgression}
- **Preferred Session Length**: ${preferences.preferredSessionLength} minutes
- **Preferred Study Time**: ${preferences.preferredStudyTime}
- **Max Daily Questions**: ${preferences.maxDailyQuestions}
- **Include Revision Days**: ${preferences.includeRevisionDays ? 'Yes' : 'No'}
- **Include Buffer Days**: ${preferences.includeBufferDays ? 'Yes' : 'No'}
- **Include Mock Tests**: ${preferences.includeMockTests ? 'Yes' : 'No'}
- **Include Interview Simulations**: ${preferences.includeInterviewSimulations ? 'Yes' : 'No'}
- **Include Spaced Repetition**: ${preferences.includeSpacedRepetition ? 'Yes' : 'No'}

## Constraints
- **Missed Day Strategy**: ${constraints.missedDayStrategy}
- **Adaptive Plan**: ${constraints.adaptive ? 'Yes' : 'No'}
- **Weekend Strategy**: ${constraints.weekendStrategy}
${constraints.obligations.length > 0 ? `\n## User Obligations\n${constraints.obligations.map(o => `- ${o.title}: ${o.recurrence} (${o.daysOfWeek.map(d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ')}) ${o.startTime} - ${o.endTime}`).join('\n')}` : ''}
${dsaSelection ? `
## DSA Content Selection

### Topics and Knowledge Level
${dsaSelection.topics.map(t => `- **${t.name}**: ${t.knowledgeLevel} (${t.difficulties.join(', ')})`).join('\n')}

### Question Distribution
- **Total Questions**: ${dsaSelection.totalQuestions}
- **Easy**: ${dsaSelection.difficultyDistribution.easy}
- **Medium**: ${dsaSelection.difficultyDistribution.medium}
- **Hard**: ${dsaSelection.difficultyDistribution.hard}

### Selected Question IDs
${JSON.stringify(dsaSelection.questionIds)}
` : ''}

---

# OUTPUT REQUIREMENTS

You must return ONLY valid JSON. No markdown. No code fences. No explanations.

The JSON must follow this exact schema:

{
  "schemaVersion": "1.0",
  "plan": {
    "name": "string",
    "objective": "string",
    "type": "string",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD",
    "timezone": "UTC",
    "strategy": {
      "intensity": "sustainable|balanced|aggressive|extreme",
      "adaptive": boolean,
      "missedDayStrategy": "move_forward|redistribute|use_buffer|reduce_workload|manual",
      "revisionStrategy": "none|weekly|biweekly|after_each_topic"
    }
  },
  "milestones": [
    {
      "title": "string",
      "description": "string (optional)",
      "targetDate": "YYYY-MM-DD",
      "tasksRequired": ["task_id_1", "task_id_2"] (optional)
    }
  ],
  "days": [
    {
      "date": "YYYY-MM-DD",
      "dayNumber": number,
      "objectives": ["objective 1", "objective 2"],
      "tasks": [
        {
          "id": "d1-t1",
          "type": "theory|problem|revision|mock|buffer|custom|adhoc",
          "title": "Task Title",
          "description": "Task description (optional)",
          "estimatedMinutes": number,
          "priority": "low|medium|high|critical",
          "questionId": "question_id (optional, for DSA problems)",
          "conceptId": "concept_id (optional)",
          "completionCriteria": ["criteria 1", "criteria 2"] (optional),
          "dependencies": ["task_id_1"] (optional)
        }
      ],
      "estimatedMinutes": number,
      "focusMinutes": number,
      "isRestDay": boolean
    }
  ]
}

# PLANNING GUIDELINES

1. **Respect Availability & Capacity**: ONLY schedule tasks on available days. The total \`estimatedMinutes\` for tasks on any given day MUST NOT EXCEED the user's daily capacity target. Treat this as a hard limit.

2. **Sprint-Based Structure**: Structure the plan like agile sprints. Group related topics into logical weekly or bi-weekly sprints. Create milestones for the completion of each sprint.

3. **Clean Output**: NO markdown formatting outside the JSON block. Do NOT include any random links, URLs, or promotional text in task descriptions. Keep notes and descriptions clean, actionable, and strictly relevant to the task.

4. **Intensity Mapping**:
   - Sustainable: 60-70% of max capacity, more buffer days, weekly revision
   - Balanced: 75-85% of max capacity, moderate buffer, biweekly revision
   - Aggressive: 85-95% of max capacity, minimal buffer, after_each_topic revision
   - Extreme: 95-100% of max capacity, no buffer, daily revision

5. **DSA Plans**: 
   - Use provided question IDs exactly as given
   - Group related concepts together (e.g., Sprint 1: Arrays & Hashing)
   - Include theory before practice problems
   - Add revision sessions after each major topic
   - Balance difficulty levels throughout

6. **Buffer Days**: Add buffer days based on intensity to handle spillover.

7. **Task Constraints**:
   - Use EXACTLY the enum values specified in the schema.
   - 'priority' MUST be one of: "low", "medium", "high", "critical".
   - 'type' MUST be one of: "theory", "problem", "revision", "mock", "buffer", "custom", "adhoc".

Return ONLY the JSON response.`;
}
