import { NextResponse } from 'next/server';
import { pool, generateId } from '@/lib/db';

export const dynamic = 'force-dynamic';

const VALID_STATUSES = new Set(['PLANNING', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD']);

function normalizeStatus(raw: unknown): string {
  if (!raw) return 'PLANNING';
  const normalized = String(raw).trim().toUpperCase().replace(/\s+/g, '_');
  if (VALID_STATUSES.has(normalized)) return normalized;
  return 'PLANNING';
}

function normalizeDate(raw: unknown): string | null {
  if (!raw) return null;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return raw.toISOString().split('T')[0];
  }
  const str = String(raw).trim();
  if (!str) return null;
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rows = Array.isArray(body?.projects) ? body.projects : [];

    if (rows.length === 0) {
      return NextResponse.json({ message: 'No project rows provided' }, { status: 400 });
    }

    const client = await pool.connect();
    let insertedCount = 0;
    const errors: { row: number; reason: string }[] = [];

    try {
      await client.query('BEGIN');

      const year = new Date().getFullYear();
      const countRes = await client.query('SELECT COUNT(*) FROM projects');
      let seqCounter = parseInt(countRes.rows[0].count, 10) + 1;

      for (let i = 0; i < rows.length; i++) {
        const item = rows[i];
        const projectName = String(item?.projectName || '').trim();
        if (!projectName) {
          errors.push({ row: i + 2, reason: 'Project Name is required' });
          continue;
        }

        let code = String(item?.projectCode || '').trim();
        if (!code) {
          const seq = String(seqCounter++).padStart(3, '0');
          code = `PRJ-${year}-${seq}`;
        }

        const id = generateId();
        const customer = String(item?.customer || '').trim() || '-';
        const region = String(item?.region || '').trim() || '-';
        const startDate = normalizeDate(item?.startDate);
        const pic = String(item?.pic || '').trim() || '';
        const whatsappNumber = String(item?.whatsappNumber || '').trim() || null;
        const projectType = String(item?.projectType || '').trim() || null;
        const status = normalizeStatus(item?.status);

        await client.query(
          `INSERT INTO projects (id, project_code, project_name, customer, region, start_date, pic, whatsapp_number, project_type, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [id, code, projectName, customer, region, startDate, pic, whatsappNumber, projectType, status]
        );

        await client.query(
          `INSERT INTO project_activities (id, project_id, action, details)
           VALUES ($1, $2, $3, $4)`,
          [generateId(), id, 'CREATED', `Project imported via Excel with Code ${code} in ${status} stage`]
        );

        insertedCount++;
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return NextResponse.json(
      {
        message: `${insertedCount} project(s) imported successfully`,
        insertedCount,
        errors,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Error importing projects:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
