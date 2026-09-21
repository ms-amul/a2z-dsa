export interface User {
  id: string;
  username: string;
  planlyAccess?: boolean; role: string;
  createdAt: string;
}

export interface Topic {
  id: string;
  step_no: number;
  sub_step_no: number;
  sl_no: number;
  step_title: string;
  sub_step_title: string;
  question_title: string;
  post_link: string | null;
  yt_link: string | null;
  plus_link: string | null;
  editorial_link: string | null;
  gfg_link: string | null;
  cs_link: string | null;
  lc_link: string | null;
  company_tags: string | null;
  difficulty: number;
  ques_topic: string;
}

export interface SubStep {
  sub_step_no: number;
  sub_step_title: string;
  topics: Topic[];
}

export interface Step {
  step_no: number;
  step_title: string;
  sub_steps: SubStep[];
}

export type A2ZSheet = Step[];

export interface SolvedMap {
  [topicId: string]: boolean;
}
