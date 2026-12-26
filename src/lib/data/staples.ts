/** Bài nền: phổ biến, dễ học, dễ tăng tải. Bộ xếp lịch ưu tiên các bài này. */
export const STAPLES: ReadonlySet<string> = new Set([
	// bài bổ sung, xem data/extra-exercises.json
	'Band_Lat_Pulldown',
	'Band_Seated_Row',
	'Band_Bent-Over_Row',
	'Band_Single-Arm_Row',
	'Band_Straight-Arm_Pulldown',
	'Band_Face_Pull',
	'Sliding_Floor_Row',
	'Machine_Pullover',
	'Single-Arm_Cable_Pullover',
	'Machine_Lateral_Raise',
	'Cable_Lateral_Raise_Behind_Back',
	'Bayesian_Cable_Curl',
	'Single-Leg_Dumbbell_Romanian_Deadlift',
	'B-Stance_Romanian_Deadlift',
	'Single-Leg_Hip_Thrust',
	'Frog_Pump',
	'Smith_Machine_Hip_Thrust',
	'Seated_Hip_Abduction_Leaning_Forward',
	'Cable_Hip_Abduction',
	'Side-Lying_Hip_Abduction',
	'Side-Lying_Hip_Adduction',
	'Single-Leg_Stability_Ball_Hamstring_Curl',
	'Bird_Dog',

	// chest
	'Pushups',
	'Incline_Push-Up',
	'Decline_Push-Up',
	'Dumbbell_Bench_Press',
	'Incline_Dumbbell_Press',
	'Dumbbell_Flyes',
	'Barbell_Bench_Press_-_Medium_Grip',
	'Barbell_Incline_Bench_Press_-_Medium_Grip',
	'Decline_Barbell_Bench_Press',
	'Cable_Crossover',
	'Cable_Chest_Press',
	'Incline_Cable_Chest_Press',
	'Machine_Bench_Press',
	'Butterfly',
	'Leverage_Incline_Chest_Press',
	'Alternating_Floor_Press',
	'Extended_Range_One-Arm_Kettlebell_Floor_Press',
	'Bench_Press_-_With_Bands',
	'Cross_Over_-_With_Bands',

	// quadriceps
	'Bodyweight_Squat',
	'Bodyweight_Walking_Lunge',
	
	'Dumbbell_Squat',
	'Dumbbell_Lunges',
	'Split_Squat_with_Dumbbells',
	'Barbell_Squat',
	'Barbell_Walking_Lunge',
	'Front_Squat_Clean_Grip',
	'Barbell_Lunge',
	
	
	'Leg_Press',
	'Leg_Extensions',
	'Hack_Squat',
	'Smith_Machine_Squat',
	'Goblet_Squat',
	'Front_Squats_With_Two_Kettlebells',
	'Squats_-_With_Bands',
	

	// hamstrings
	'Natural_Glute_Ham_Raise',
	'Stiff-Legged_Dumbbell_Deadlift',
	
	'Romanian_Deadlift',
	'Stiff-Legged_Barbell_Deadlift',
	'Sumo_Deadlift',
	'Lying_Leg_Curls',
	'Seated_Leg_Curl',
	'Smith_Machine_Stiff-Legged_Deadlift',
	'One-Arm_Kettlebell_Swings',
	'Kettlebell_One-Legged_Deadlift',
	'Band_Good_Morning',
	'Band_Good_Morning_Pull_Through',

	// glutes
	'Butt_Lift_Bridge',
	'Single_Leg_Glute_Bridge',
	'Step-up_with_Knee_Raise',
	'Barbell_Hip_Thrust',
	'Barbell_Glute_Bridge',
	'Pull_Through',
	'One-Legged_Cable_Kickback',
	'Hip_Extension_with_Bands',
	'Hip_Lift_with_Band',

	// lats
	'Pullups',
	'Chin-Up',
	'V-Bar_Pullup',
	'Bent-Arm_Barbell_Pullover',
	'Wide-Grip_Lat_Pulldown',
	'Underhand_Cable_Pulldowns',
	'Straight-Arm_Pulldown',
	'Leverage_Iso_Row',

	// middle back
	'One-Arm_Dumbbell_Row',
	'Bent_Over_Two-Dumbbell_Row',
	'Dumbbell_Incline_Row',
	'Bent_Over_Barbell_Row',
	'Incline_Bench_Pull',
	'T-Bar_Row_with_Handle',
	'Seated_Cable_Rows',
	'Seated_One-arm_Cable_Pulley_Rows',
	'Leverage_High_Row',
	'Smith_Machine_Bent_Over_Row',
	'One-Arm_Kettlebell_Row',
	'Two-Arm_Kettlebell_Row',

	// shoulders
	
	'Seated_Dumbbell_Press',
	'Dumbbell_Shoulder_Press',
	'Side_Lateral_Raise',
	'Reverse_Flyes',
	'Standing_Military_Press',
	'Barbell_Shoulder_Press',
	'Barbell_Rear_Delt_Row',
	'Seated_Cable_Shoulder_Press',
	'Cable_Seated_Lateral_Raise',
	'Cable_Rear_Delt_Fly',
	'Face_Pull',
	'Machine_Shoulder_Military_Press',
	'Leverage_Shoulder_Press',
	'Reverse_Machine_Flyes',
	'Kettlebell_Arnold_Press',
	'Two-Arm_Kettlebell_Military_Press',
	'Band_Pull_Apart',
	'Lateral_Raise_-_With_Bands',
	'Shoulder_Press_-_With_Bands',

	// biceps
	'Dumbbell_Bicep_Curl',
	'Hammer_Curls',
	'Incline_Dumbbell_Curl',
	'Barbell_Curl',
	'Preacher_Curl',
	'Standing_Biceps_Cable_Curl',
	'Cable_Hammer_Curls_-_Rope_Attachment',
	'Machine_Bicep_Curl',
	'Machine_Preacher_Curls',
	'EZ-Bar_Curl',
	'Spider_Curl',
	

	// triceps
	'Dips_-_Triceps_Version',
	'Incline_Push-Up_Close-Grip',
	'Seated_Triceps_Press',
	'Dumbbell_Tricep_Extension_-Pronated_Grip',
	'Close-Grip_Dumbbell_Press',
	'Close-Grip_Barbell_Bench_Press',
	'Standing_Overhead_Barbell_Triceps_Extension',
	'Triceps_Pushdown',
	'Triceps_Pushdown_-_Rope_Attachment',
	'Cable_Rope_Overhead_Triceps_Extension',
	'Dip_Machine',
	'Machine_Triceps_Extension',
	'Kettlebell_Overhead_Triceps_Extension',
	'Band_Skull_Crusher',
	'EZ-Bar_Skullcrusher',
	'Close-Grip_EZ-Bar_Press',
	'Lying_Triceps_Press',

	// abdominals
	'Plank',
	'Dead_Bug',
	'Crunches',
	'Reverse_Crunch',
	
	'3_4_Sit-Up',
	
	
	
	'Cable_Crunch',
	'Pallof_Press',
	'Standing_Cable_Wood_Chop',
	'Ab_Crunch_Machine',
	

	// calves
	'Standing_Dumbbell_Calf_Raise',
	'Dumbbell_Seated_One-Leg_Calf_Raise',
	'Standing_Barbell_Calf_Raise',
	'Barbell_Seated_Calf_Raise',
	'Seated_Calf_Raise',
	'Standing_Calf_Raises',
	'Calf_Raises_-_With_Bands',

	// traps
	
	'Dumbbell_Shrug',
	'Barbell_Shrug',
	'Cable_Shrugs',
	'Leverage_Shrug',
	
	

	// forearms
	'Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench',
	'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench',
	'Cable_Wrist_Curl',

	// lower back
	'Rack_Pulls',

	// adductors
	'Cable_Hip_Adduction',
	'Thigh_Adductor',
	'Band_Hip_Adductions',

	// abductors
	'Thigh_Abductor',
	'Monster_Walk',

	// glutes+hamstrings+quadriceps
	'Barbell_Deadlift',
]);
