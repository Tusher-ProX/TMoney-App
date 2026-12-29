export class TmoneyError extends Error {
  code: string;
  constructor(message: string, code = 'TMONEY') {
    super(message);
    this.code = code;
    this.name = new.target.name;
  }
}
export class ValidationError extends TmoneyError {
  fields: Record<string, string>;
  constructor(fields: Record<string, string>) {
    super(Object.values(fields).join('\n'), 'VALIDATION');
    this.fields = fields;
  }
}
export class NotFoundError extends TmoneyError {
  constructor(public entity: string, public id: string) {
    super(`${entity} was not found. The list has been refreshed.`, 'NOT_FOUND');
  }
}
export class EstimateLockedError extends TmoneyError {
  constructor() {
    super('Previous-day estimates cannot be edited.', 'ESTIMATE_LOCKED');
  }
}
export class DuplicateEstimateConflict extends TmoneyError {}
export class AuthRequiredError extends TmoneyError {
  constructor() {
    super('Please sign in with Google to use cloud backup.', 'AUTH_REQUIRED');
  }
}
export class NetworkPolicyError extends TmoneyError {}
export class SyncError extends TmoneyError {}
export type ImportReason =
  | 'invalid_json'
  | 'unsupported_schema'
  | 'invalid_record'
  | 'too_large';
export class ImportError extends TmoneyError {
  constructor(public reason: ImportReason, message: string) {
    super(message, 'IMPORT');
  }
}
