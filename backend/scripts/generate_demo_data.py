import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta
import os

def generate_healthcare():
    np.random.seed(42)
    random.seed(42)
    
    patients = [f"PAT_{i:04d}" for i in range(1, 101)]
    diagnoses = [
        "hypertension", "diabetes_type2", "hyperlipidemia", 
        "obesity", "osteoarthritis", "depression", "anxiety",
        "asthma", "copd", "gerd", "chronic_kidney_disease"
    ]
    
    start_date = datetime(2023, 1, 1)
    
    data = []
    visit_counter = 1
    
    for patient in patients:
        num_visits = np.random.poisson(3) + 1
        
        for _ in range(num_visits):
            visit_id = f"V_{visit_counter:05d}"
            visit_counter += 1
            
            visit_date = start_date + timedelta(days=random.randint(0, 365))
            
            num_diagnoses = np.random.poisson(1.5) + 1
            
            visit_diagnoses = []
            first_diag = random.choice(diagnoses)
            visit_diagnoses.append(first_diag)
            
            if first_diag == "diabetes_type2" and random.random() < 0.6:
                visit_diagnoses.append("hypertension")
            if first_diag == "hypertension" and random.random() < 0.4:
                visit_diagnoses.append("hyperlipidemia")
            if first_diag == "depression" and random.random() < 0.5:
                visit_diagnoses.append("anxiety")
                
            while len(visit_diagnoses) < num_diagnoses and len(visit_diagnoses) < len(diagnoses):
                next_diag = random.choice(diagnoses)
                if next_diag not in visit_diagnoses:
                    visit_diagnoses.append(next_diag)
            
            for d in visit_diagnoses:
                severity = min(10, max(1, int(np.random.normal(5, 2))))
                data.append({
                    "visit_id": visit_id,
                    "patient_id": patient,
                    "diagnosis": d,
                    "visit_date": visit_date.strftime("%Y-%m-%d %H:%M:%S"),
                    "severity_score": severity
                })
                
    df = pd.DataFrame(data)
    os.makedirs("../../data", exist_ok=True)
    out_path = "../../data/healthcare_sample.csv"
    df.to_csv(out_path, index=False)
    print(f"Generated {out_path} with {len(df)} rows.")

def generate_education():
    np.random.seed(43)
    random.seed(43)
    
    students = [f"STU_{i:04d}" for i in range(1, 151)]
    courses = [
        "intro_cs", "data_structures", "algorithms", "databases",
        "machine_learning", "web_dev", "calc_1", "calc_2",
        "linear_algebra", "discrete_math", "physics_1"
    ]
    
    semesters = ["2023_FALL", "2024_SPRING", "2024_FALL"]
    
    data = []
    
    for student in students:
        for sem in semesters:
            if random.random() < 0.2:
                continue
                
            num_courses = random.randint(2, 5)
            
            sem_courses = []
            first_course = random.choice(courses)
            sem_courses.append(first_course)
            
            if first_course == "intro_cs" and random.random() < 0.8:
                sem_courses.append("calc_1")
            if first_course == "data_structures" and random.random() < 0.7:
                sem_courses.append("discrete_math")
            if first_course == "machine_learning" and random.random() < 0.6:
                sem_courses.append("linear_algebra")
                
            while len(sem_courses) < num_courses and len(sem_courses) < len(courses):
                next_course = random.choice(courses)
                if next_course not in sem_courses:
                    sem_courses.append(next_course)
            
            base_aptitude = np.random.normal(75, 10)
            
            sem_date = datetime(2023, 9, 1) if sem == "2023_FALL" else (
                datetime(2024, 1, 15) if sem == "2024_SPRING" else datetime(2024, 9, 1))
            sem_date += timedelta(days=random.randint(0, 10))
            
            for c in sem_courses:
                grade = min(100, max(0, int(np.random.normal(base_aptitude, 5))))
                data.append({
                    "semester_id": sem,
                    "student_id": student,
                    "course_name": c,
                    "enrollment_date": sem_date.strftime("%Y-%m-%d %H:%M:%S"),
                    "grade": grade
                })
                
    df = pd.DataFrame(data)
    os.makedirs("../../data", exist_ok=True)
    out_path = "../../data/education_sample.csv"
    df.to_csv(out_path, index=False)
    print(f"Generated {out_path} with {len(df)} rows.")

if __name__ == "__main__":
    generate_healthcare()
    generate_education()
