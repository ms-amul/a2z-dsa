import mongoose from 'mongoose';
import User from '@/app/models/User';
import Plan from '@/app/models/Plan';
import PlanDay from '@/app/models/PlanDay';
import Task from '@/app/models/Task';
import Obligation from '@/app/models/Obligation';
import Milestone from '@/app/models/Milestone';
import ExecutionEvent from '@/app/models/ExecutionEvent';
import UserProgress from '@/app/models/UserProgress';
import Progress from '@/app/models/Progress';
import SiteVisit from '@/app/models/SiteVisit';
import ChatMessage from '@/app/models/ChatMessage';

export async function deleteUsersAndData(userIds: string[]) {
  if (!userIds.length) return 0;

  const objectIds = userIds.map(id => new mongoose.Types.ObjectId(id));
  const stringIds = userIds;

  await Promise.all([
    Plan.deleteMany({ userId: { $in: stringIds } }),
    PlanDay.deleteMany({ userId: { $in: stringIds } }),
    Task.deleteMany({ userId: { $in: stringIds } }),
    Obligation.deleteMany({ userId: { $in: stringIds } }),
    Milestone.deleteMany({ userId: { $in: stringIds } }),
    ExecutionEvent.deleteMany({ userId: { $in: stringIds } }),
    UserProgress.deleteMany({ userId: { $in: stringIds } }),
    Progress.deleteMany({ userId: { $in: stringIds } }),
    SiteVisit.deleteMany({ userId: { $in: objectIds } }),
    ChatMessage.deleteMany({ $or: [{ senderId: { $in: objectIds } }, { recipientId: { $in: objectIds } }] }),
    User.updateMany(
      { starredUserIds: { $in: objectIds } },
      { $pull: { starredUserIds: { $in: objectIds } } }
    )
  ]);

  const result = await User.deleteMany({ _id: { $in: objectIds } });
  return result.deletedCount || 0;
}