# Escape Room Captcha Login System

An escape-room CAPTCHA demo with optional login usability data collection and offline cohort classification.

## 🌟 Features

- **Gamified Captcha Experience**: The escape-room demo randomly presents one puzzle per login attempt:
  - Rotate bottles and order their numbers by alcohol strength
  - Reveal glowing digits on a brick wall with blue light
  - Assemble torn letter fragments and turn the letter over to reveal a code
  - Match a key shape to the lock and insert it
- **Data Collection & Training**: Collects opt-in login interaction summaries and trains an offline model using labeled study sessions.

## 🛠️ Technology Stack

- **Frontend**: Next.js (App Router), React, CSS Modules, Lucide React

- **AI / Machine Learning**: Python, scikit-learn

## 📂 Project Structure

- `/src`: Next.js frontend code (Pages, API routes, Components, Utilities).
- `/model`: Login study training script and generated model.
- `/dataset/login-study`: Labeled login interaction summaries used for model training.

## 🚀 Getting Started

### Prerequisites

- Node.js 20.9 or later
- Python 3.10+ (for AI model training and evaluation)

### Installation

1. **Install Node dependencies from the project folder**
   ```bash
   npm install
   ```

2. **Run the Next.js Development Server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### 로그인 사용성 데이터 수집

로컬 참가자 테스트에서 `.env.local`에 `NEXT_PUBLIC_LOGIN_STUDY=1`을 추가하고 개발 서버를 시작합니다. 로그인 화면에서 참가자가 연구 참여를 선택한 다음 폼을 제출하면 모집 그룹에 해당하는 폴더에 세션별 JSON 파일이 생성됩니다. 현재 수집 그룹은 일반 사용자이며, 새 파일은 `dataset/login-study/general/`에 `label: "general"`로 저장됩니다. 디지털 취약 계층 수집분의 경로는 `dataset/login-study/digitally_vulnerable/`입니다. 한 번 제출하면 동의 체크가 해제됩니다.

각 파일에는 세션 ID, 동의 후 제출까지 걸린 시간, 첫 클릭까지 걸린 시간, 클릭과 입력 장치별 누름 횟수, 입력칸 포커스와 재방문 횟수, 브라우저 폼 검증 오류 횟수가 들어갑니다. 클릭이 없으면 `firstClickMs`는 `null`입니다. 제출을 완료한 세션만 서버 로컬 디스크에 저장됩니다.

### 로그인 사용성 데이터로 모델 학습

Python 환경에 `scikit-learn`을 설치한 뒤 `python model/train_login_study.py`를 실행합니다. 두 그룹의 세션 JSON을 읽어 로지스틱 회귀 모델을 학습하고 `model/login_study_classifier.joblib`에 저장합니다. 터미널에는 계층화 교차 검증의 정확도, 균형 정확도, 혼동 행렬이 출력됩니다. 최종 모델은 전체 세션으로 학습합니다.

평가 단위는 세션입니다. 현재 수집 데이터에는 참가자 ID가 없어 동일 참가자의 세션이 학습과 평가에 함께 들어갈 수 있습니다.

학습에서는 Next.js 서버가 사용하는 `model/login_study_classifier.json`도 생성합니다. 로그인 전에 상호작용 사용에 동의하면 서버가 요약값을 한 번 분류합니다. `general` 예측에는 기본 방탈출을, `digitally_vulnerable` 예측에는 직관적인 단서와 단순한 조작을 사용하는 방탈출을 연결합니다. 각 버전에서 네 퍼즐 중 하나를 무작위로 표시합니다. `NEXT_PUBLIC_LOGIN_STUDY=0`이면 분류에 전달된 요약값은 데이터셋에 저장되지 않습니다.

### CAPTCHA 조작 데이터 수집

`.env.local`의 `NEXT_PUBLIC_CAPTCHA_STUDY=accessible`은 쉬운 방탈출 퍼즐의 수집을 켭니다. `NEXT_PUBLIC_CAPTCHA_STUDY=1`은 기본 퍼즐의 수집을 켜고, `0`은 수집을 끕니다. 두 버전 모두 완료 세션을 `dataset/captcha-study/human/`에 저장합니다. 새 기록의 `variant`는 퍼즐 버전(`standard` 또는 `accessible`)을 나타냅니다. 이전 기록의 `variant`가 없으면 기본 버전에서 수집한 것입니다.

기록에는 이동 표본 수, 패널 대각선을 1,000으로 정규화한 누적 마우스 이동 거리, 이동 시간, 클릭 및 입력 장치별 누름 횟수, 첫 클릭까지 걸린 시간, 전체 풀이 시간이 들어갑니다. 퍼즐 종류, 결과와 시도 횟수는 세션 정보입니다. 좌표와 입력 내용은 저장하지 않습니다. 동의하지 않거나 풀이를 중단한 세션은 저장하지 않습니다.

### CAPTCHA 이상치 모델 학습

`python model/train_captcha_study.py`를 실행하면 `dataset/captcha-study/human/`의 사람 세션을 모아 Isolation Forest 모델을 학습하고 `model/captcha_isolation_forest.joblib`에 저장합니다. 퍼즐 버전은 교차 검증의 분할에만 사용하고, 모델에는 행동 요약값만 입력합니다. 이상치 비율 설정값은 `0.05`입니다.

세션 하나를 확인하려면 `python model/train_captcha_study.py --score <세션_JSON>`을 실행합니다. `decision_score`가 음수면 이상치입니다. 현재 교차 검증은 사람 세션의 이상치 표시 비율을 보여 줍니다.

CAPTCHA를 맞히면 Next.js 서버가 같은 Python 모델로 행동 요약을 검사하고, 이상치에는 `인증 실패 - 봇 감지`를 표시합니다. 서버에서 실행 가능한 `python`과 학습된 모델 파일이 필요합니다. 별도 Python 실행 경로는 `CAPTCHA_PYTHON`으로 지정할 수 있습니다. 데이터셋 수집이 꺼져 있으면 이 검사에서 사용한 요약값은 저장하지 않습니다.

## 📝 License
This project is [MIT](https://choosealicense.com/licenses/mit/) licensed.
