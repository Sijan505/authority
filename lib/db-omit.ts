/** Photos stored in the database are never loaded unless a query asks for them (lib/db.ts, scripts). */
export const DB_OMIT = { user: { photo: true, accessCodeHash: true }, placePhoto: { data: true }, exchangePhoto: { data: true, dataSmall: true } } as const;
