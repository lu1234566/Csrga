import type { HubDataset } from '../types/pedagogical';
export function syntheticPrivateBase(): HubDataset {
  return {
    sourceMode:'local',
    sourceRows:[], sourceResources:[],
    sourceInfo:{namedRows:1,emailLinks:0,documentLinks:0,distinctDocumentIds:0,unassignedRows:1,files:1},
    classes:[{id:'SEM_TURMA',code:'SEM_TURMA',label:'Sem turma',programStage:'DP',leadMentor:'',studentCount:1,legacyDocsCount:0}],
    students:[{id:'synthetic',raCode:'',fullName:'Pessoa Fictícia',institutionalEmail:'',classCode:'SEM_TURMA',programStage:'DP',academicYear:2026,status:'ativo',areasOfInterest:[],clubs:[],olympiads:[],hasPei:false,hasDietaryAlert:false,hasCareAlert:false,councilAlert:false,councilSummary:'',hasMailtoInSource:false}],
    milestones:[],supportPlans:[],peiRecords:{},timelineRecords:[],alerts:[],legacyLinks:[],auditLogs:[],etlAnomalies:[],
  };
}
