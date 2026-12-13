// pages/api/goals/route.ts
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/firebaseAdmin'
import { parseGoalYear, resolveGoalYear } from '@/lib/goal-year'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category')
    const status = searchParams.get('status')
    const year = searchParams.get('year')

    let query: FirebaseFirestore.Query = db.collection('goals')

    // Filtrar por userId
    query = query.where('userId', '==', session.user.id)

    // Categoria e status são filtrados em memória (abaixo) para não exigir
    // índices compostos no Firestore (where + where + orderBy dava erro 500)

    // Ordenar por data de criação (descendente)
    const snapshot = await query.orderBy('createdAt', 'desc').get()

    const goals = []
    
    // Determinar o ano para filtro (padrão: ano atual)
    const filterYear = parseGoalYear(year) ?? new Date().getFullYear()

    for (const doc of snapshot.docs) {
      const goalData = doc.data()
      const goal = { id: doc.id, ...goalData }

      if (category && category !== 'TODAS' && goalData.category !== category) {
        continue
      }
      if (status && status !== 'TODOS' && goalData.status !== status) {
        continue
      }

      // Filtrar pelo ano da meta (campo `year`; metas antigas usam prazo/criação)
      const goalYear = resolveGoalYear(goalData)
      if (goalYear !== null && goalYear !== filterYear) {
        continue
      }

      // Buscar tasks relacionadas
      const tasksSnapshot = await db
        .collection('tasks')
        .where('goalId', '==', doc.id)
        .get()
      const tasks = tasksSnapshot.docs.map(t => ({ id: t.id, ...t.data() }))

      // Buscar reflections relacionadas
      const reflectionsSnapshot = await db
        .collection('reflections')
        .where('goalId', '==', doc.id)
        .get()
      const reflections = reflectionsSnapshot.docs.map(r => ({
        id: r.id,
        ...r.data(),
      }))

      goals.push({
        ...goal,
        tasks,
        reflections,
      })
    }

    return NextResponse.json(goals)
  } catch (error) {
    console.error('Erro ao buscar metas:', error)
    return NextResponse.json(
      { error: 'Erro ao buscar metas' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const { title, description, category, deadline, priority, year } = body

    if (!title || !category || !priority) {
      return NextResponse.json(
        { error: 'Campos obrigatórios faltando' },
        { status: 400 }
      )
    }

    // Ano da meta: o informado; senão o do prazo; senão o ano atual
    const goalYear =
      parseGoalYear(year) ??
      (deadline ? new Date(deadline).getFullYear() : new Date().getFullYear())

    if (year !== undefined && year !== null && year !== '' && parseGoalYear(year) === null) {
      return NextResponse.json({ error: 'Ano inválido' }, { status: 400 })
    }

    const newGoal = {
      title,
      description: description || '',
      category,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      priority,
      year: goalYear,
      status: 'EM_ANDAMENTO',
      userId: session.user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const docRef = await db.collection('goals').add(newGoal)
    const goal = { id: docRef.id, ...newGoal }

    return NextResponse.json(goal, { status: 201 })
  } catch (error) {
    console.error('Erro ao criar meta:', error)
    return NextResponse.json(
      { error: 'Erro ao criar meta' },
      { status: 500 }
    )
  }
}
