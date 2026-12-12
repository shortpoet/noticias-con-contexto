export const activeUser =
  "SELECT userId FROM sessions WHERE digest=?1 AND expires>unixepoch()";
export const access = `SELECT role FROM memberships WHERE userId=(${activeUser}) AND groupId=?2`;
export const owner = `(${access})='owner'`;
export const writer = `(${access}) IN ('owner','editor')`;
const availableOwner = `EXISTS (SELECT 1 FROM memberships WHERE groupId=?2 AND userId<>?3 AND role='owner')`;

const memberToChange = `groupId=?2 AND userId=?3 AND ${owner} AND (role<>'owner' OR ${availableOwner})`;
export const removeMember = `DELETE FROM memberships WHERE ${memberToChange} RETURNING userId`;
export const assignRole = `UPDATE memberships SET role=?4 WHERE ${memberToChange} RETURNING userId`;
export const acceptInvite = `UPDATE invitations SET redeemedBy=(${activeUser})
  WHERE digest=?2 AND expires>unixepoch() AND EXISTS (${activeUser})
    AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.groupId=invitations.groupId AND m.userId=(${activeUser}))
  RETURNING groupId AS id`;
