import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CircleDot,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  ComplaintStatus,
  DepartmentStatus,
  NetworkStatus,
  PriorityLevel,
  SystemPrepStatus,
  TaskStatus,
} from '../types/itOps';

export function PriorityLabel({ priority }: { priority: PriorityLevel }) {
  switch (priority) {
    case PriorityLevel.Critical:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          Critical
        </span>
      );
    case PriorityLevel.High:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          High
        </span>
      );
    case PriorityLevel.Medium:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <CircleDot className="h-3.5 w-3.5 shrink-0" />
          Medium
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          Low
        </span>
      );
  }
}

export function NetworkStatusLabel({ status }: { status: NetworkStatus }) {
  switch (status) {
    case NetworkStatus.Operational:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Operational
        </span>
      );
    case NetworkStatus.Degraded:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Degraded
        </span>
      );
    case NetworkStatus.Outage:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          Outage
        </span>
      );
  }
}

export function ComplaintStatusColor(status: ComplaintStatus): string {
  switch (status) {
    case ComplaintStatus.Open:
      return 'text-red-700';
    case ComplaintStatus.InProgress:
      return 'text-blue-700';
    case ComplaintStatus.PendingParts:
      return 'text-amber-700';
    case ComplaintStatus.Resolved:
      return 'text-emerald-700';
    case ComplaintStatus.Closed:
      return 'text-slate-600';
  }
}

export function SystemStatusLabel({ status }: { status: SystemPrepStatus }) {
  switch (status) {
    case SystemPrepStatus.Deployed:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Deployed
        </span>
      );
    case SystemPrepStatus.Testing:
    case SystemPrepStatus.Configured:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          {status}
        </span>
      );
    case SystemPrepStatus.Maintenance:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          Maintenance
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          {status}
        </span>
      );
  }
}

export function TaskStatusLabel({ status }: { status: TaskStatus }) {
  switch (status) {
    case TaskStatus.Completed:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Completed
        </span>
      );
    case TaskStatus.InProgress:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          In Progress
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          Todo
        </span>
      );
  }
}

export function DeptStatusLabel({ status }: { status: DepartmentStatus }) {
  switch (status) {
    case DepartmentStatus.Active:
      return <span className="text-xs font-semibold text-emerald-700">Active</span>;
    case DepartmentStatus.Onboarding:
      return <span className="text-xs font-semibold text-blue-700">Onboarding</span>;
    case DepartmentStatus.Maintenance:
      return <span className="text-xs font-semibold text-amber-700">Maintenance</span>;
  }
}
