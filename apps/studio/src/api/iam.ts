import { request } from "./pages";

export type SubjectStatus = "active" | "disabled";
export type ResourceType = "platform" | "page" | "template";

export type Subject = {
  id: string;
  sub: string;
  displayName: string;
  email: string | null;
  status: SubjectStatus;
  createdAt: string;
  updatedAt: string;
};

export type Role = {
  id: string;
  key: string;
  name: string;
  description: string;
  builtin: boolean;
  permissions: string[];
};

export type Permission = {
  id: string;
  key: string;
  name: string;
  resourceType: string;
  description: string;
};

export type Grant = {
  id: string;
  sub: string;
  displayName: string;
  roleKey: string;
  roleName: string;
  resourceType: ResourceType;
  resourceId: string | null;
  createdAt: string;
  createdBySub: string | null;
};

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const iamApi = {
  listSubjects: () => request<Subject[]>("/iam/subjects"),
  upsertSubject: (sub: string, input: { displayName: string; email: string | null }) =>
    request<Subject>(`/iam/subjects/${encodeURIComponent(sub)}`, json("PUT", input)),
  setSubjectStatus: (sub: string, status: SubjectStatus) =>
    request<Subject>(`/iam/subjects/${encodeURIComponent(sub)}`, json("PATCH", { status })),
  listRoles: () => request<Role[]>("/iam/roles"),
  listPermissions: () => request<Permission[]>("/iam/permissions"),
  listGrants: () => request<Grant[]>("/iam/grants"),
  createGrant: (input: { sub: string; roleKey: string; resourceType: ResourceType; resourceId: string | null }) =>
    request<Grant>("/iam/grants", json("POST", input)),
  deleteGrant: (id: string) => request<{ id: string }>(`/iam/grants/${id}`, { method: "DELETE" }),
};
