
import os
from pathlib import Path

import pymysql
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware


# Load environment variables from the project root
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")


# Initialize FastAPI
app = FastAPI(title="India Demographics Explorer")


# Allow requests from the local React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Database connection
def get_db_connection():
    password = os.getenv("DB_PASSWORD")

    if not password:
        raise RuntimeError(
            "DB_PASSWORD is missing. Check your root .env file."
        )

    return pymysql.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "root"),
        password=password,
        database=os.getenv("DB_NAME", "india_demographics"),
        port=int(os.getenv("DB_PORT", "3306")),
        cursorclass=pymysql.cursors.DictCursor,
    )


# Home endpoint
@app.get("/")
def home():
    return {"message": "Welcome to India Demographics Explorer!"}


# Health check endpoint
@app.get("/health")
def health_check():
    return {"status": "healthy"}


# Get all states
@app.get("/states")
def get_states():
    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT state_id, state_name, state_code, area_km2
                FROM states
                ORDER BY state_name
            """)
            states = cursor.fetchall()

        return states

    except pymysql.MySQLError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve states from the database",
        )

    finally:
        if connection is not None:
            connection.close()


# Get one state by ID
@app.get("/states/{state_id}")
def get_state_by_id(state_id: int):
    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT state_id, state_name, state_code, area_km2
                FROM states
                WHERE state_id = %s
                """,
                (state_id,),
            )
            state = cursor.fetchone()

        if state is None:
            raise HTTPException(
                status_code=404,
                detail="State not found",
            )

        return state

    except pymysql.MySQLError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve state from the database",
        )

    finally:
        if connection is not None:
            connection.close()


# Get demographic records for a state
@app.get("/states/{state_id}/demographics")
def get_state_demographics(state_id: int):
    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    year,
                    population,
                    literacy_rate
                FROM state_demographics
                WHERE state_id = %s
                ORDER BY year
                """,
                (state_id,),
            )
            records = cursor.fetchall()

        if not records:
            raise HTTPException(
                status_code=404,
                detail="No demographic records found for this state",
            )

        return records

    except pymysql.MySQLError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve demographic data",
        )

    finally:
        if connection is not None:
            connection.close()


# Compare selected states for a given year
@app.get("/compare")
def compare_states(
    state_ids: list[int] = Query(min_length=2, max_length=10),
    year: int = Query(default=2011, ge=1900, le=2100),
):
    placeholders = ", ".join(["%s"] * len(state_ids))

    query = f"""
        SELECT
            s.state_id,
            s.state_name,
            d.year,
            d.population,

            DENSE_RANK() OVER (
                ORDER BY d.population DESC
            ) AS population_dense_rank,

            RANK() OVER (
                ORDER BY d.population DESC
            ) AS population_rank,

            CASE
                WHEN d.population >= 100000000 THEN 'Very Large'
                WHEN d.population >= 50000000 THEN 'Large'
                ELSE 'Smaller'
            END AS population_category,

            d.urban_population,

            ROUND(
                (d.urban_population / d.population) * 100, 2
            ) AS urbanization_rate,

            d.rural_population,

            ROUND(
                (d.rural_population / d.population) * 100, 2
            ) AS rural_population_rate,

            d.literacy_rate,

            RANK() OVER (
                ORDER BY d.literacy_rate DESC
            ) AS literacy_rank,

            CASE
                WHEN d.literacy_rate >= 85 THEN 'High'
                WHEN d.literacy_rate >= 75 THEN 'Medium'
                ELSE 'Low'
            END AS literacy_category,

            s.area_km2,

            RANK() OVER (
                ORDER BY (d.population / s.area_km2) DESC
            ) AS density_rank,

            ROUND(
                d.population / s.area_km2, 2
            ) AS population_density

        FROM states s
        JOIN state_demographics d
            ON s.state_id = d.state_id
        WHERE d.year = %s
          AND s.state_id IN ({placeholders})
        ORDER BY d.population DESC
    """

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(query, (year, *state_ids))
            results = cursor.fetchall()

        if len(results) < 2:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"At least two states with {year} "
                    "demographic data are required"
                ),
            )

        return results

    except pymysql.MySQLError:
        raise HTTPException(
            status_code=500,
            detail="Unable to compare states",
        )

    finally:
        if connection is not None:
            connection.close()


# Dashboard summary
@app.get("/summary")
def get_summary(
    year: int = Query(default=2011, ge=1900, le=2100),
):
    connection = None

    query = """
        SELECT
            (SELECT COUNT(*) FROM states) AS total_states,

            (SELECT SUM(population)
             FROM state_demographics
             WHERE year = %s) AS total_population,

            (SELECT ROUND(AVG(literacy_rate), 2)
             FROM state_demographics
             WHERE year = %s) AS average_literacy_rate,

            (SELECT s.state_name
             FROM states s
             JOIN state_demographics d
                 ON s.state_id = d.state_id
             WHERE d.year = %s
             ORDER BY d.population DESC
             LIMIT 1) AS most_populous_state
    """

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(query, (year, year, year))
            summary = cursor.fetchone()

        if summary["total_population"] is None:
            raise HTTPException(
                status_code=404,
                detail="No demographic data found for the requested year",
            )

        return summary

    except pymysql.MySQLError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve dashboard summary",
        )

    finally:
        if connection is not None:
            connection.close()
