import React from 'react';
import type { StaffRole, Student, TeamMember, TimelineRecord } from '../types/pedagogical';
import { RecordForm } from './RecordForm';
import { Dialog } from './ui';
import { getTodayIso } from '../lib/schoolDate';

interface QuickRecordModalProps {
  open: boolean;
  students: Student[];
  student?: Student;
  activeRole: StaffRole;
  currentUserName: string;
  currentUserUid: string;
  saveNotice?: string;
  team?: TeamMember[];
  me?: TeamMember;
  defaultOwner?: string;
  onClose: () => void;
  onCreateTimelineRecord: (record: Omit<TimelineRecord, 'id'>) => void;
}

export const QuickRecordModal: React.FC<QuickRecordModalProps> = ({
  open, students, student, activeRole, currentUserName, currentUserUid, saveNotice, team, me, defaultOwner, onClose, onCreateTimelineRecord,
}) => (
  <Dialog open={open} onClose={onClose} title="Novo registro"
    description={student ? `${student.fullName} · conversa, reunião ou observação` : 'Conversa, reunião ou observação sobre um estudante'}>
    <RecordForm key={(student?.id ?? 'any') + String(open)} role={activeRole} author={{ uid: currentUserUid, name: currentUserName }}
      today={getTodayIso()} students={students} student={student} saveNotice={saveNotice} team={team} me={me} defaultOwner={defaultOwner}
      onCancel={onClose} onSubmit={record => { onCreateTimelineRecord(record); onClose(); }} />
  </Dialog>
);
